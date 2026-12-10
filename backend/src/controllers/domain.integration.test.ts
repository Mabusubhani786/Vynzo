import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { connectPrisma, disconnectPrisma } from "@/infrastructure/db/prisma.ts";
import { testDatabaseUri } from "@/infrastructure/db/test-database-uri.ts";
import { Project } from "@/schemas/collections/project.schema.ts";
import { Team } from "@/schemas/collections/team.schema.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace_membership.schema.ts";
import domain from "./domain.controller.ts";
import { collaboration } from "./collaboration.controller.ts";
import * as permissions from "./project-permissions.ts";

const uri = process.env.VYNZO_TEST_MONGODB_URI;
const owner = { member_id: "owner", email: "owner@example.test" };
const member = { member_id: "member", email: "member@example.test" };
const viewer = { member_id: "viewer", email: "viewer@example.test" };
const workspaceId = "workspace";

async function enrollFixture(teamId: string, memberId: string) {
  await Team.updateOne({ team_id: teamId }, { $push: { member_ids: { member_id: memberId, role: "TEAM_MEMBER" } } });
}

describe.runIf(Boolean(uri))("project, board, and team-owned tasks", () => {
  beforeAll(async () => {
    const databaseUri = testDatabaseUri(uri!, `vynzo_domain_test_${randomUUID().replaceAll("-", "")}`);
    await mongoose.connect(databaseUri, { serverSelectionTimeoutMS: 5_000 });
    await connectPrisma(databaseUri);
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    await Workspace.create({ workspace_id: workspaceId, name: "Studio", owner_member_id: owner.member_id });
    await WorkspaceMembership.create([
      { workspace_id: workspaceId, member_id: member.member_id, role_code: "MEMBER" },
      { workspace_id: workspaceId, member_id: viewer.member_id, role_code: "VIEWER" },
    ]);
  }, 15_000);

  afterAll(async () => {
    await disconnectPrisma();
    if (mongoose.connection.readyState !== 1) return;
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("persists the primary board, serializes versioned moves, and protects active teams", async () => {
    const project = await domain.createProject(owner, {
      workspace_id: workspaceId, name: "Core workflow", initial_team_name: "Engineering",
    });
    const board = await domain.getBoard(member, project.project_id);
    expect(board.board.board_id).toBe(project.primary_board_id);
    expect(board.columns.map(({ name }) => name)).toEqual(["To Do", "In Progress", "Review", "Done"]);
    expect(board.can_write).toBe(false);
    expect((await domain.getBoard(viewer, project.project_id)).can_write).toBe(false);

    const first = board.columns[0]!;
    const second = board.columns[1]!;
    const teamId = project.team_ids[0]!;
    const input = { title: "Build board", team_id: teamId, column_id: first.column_id };
    await expect(domain.createTask(viewer, project.project_id, input)).rejects.toMatchObject({ statusCode: 403 });
    await enrollFixture(teamId, member.member_id);
    const task = await domain.createTask(member, project.project_id, { ...input, assignee_id: member.member_id });
    expect(task).toMatchObject({ version: 1, board_id: project.primary_board_id, team_id: teamId, assignee_id: member.member_id });

    await expect(domain.changeColumn(owner, first.column_id, null)).rejects.toMatchObject({ statusCode: 409 });
    await expect(domain.removeProjectTeam(owner, project.project_id, teamId)).rejects.toMatchObject({ statusCode: 409 });
    await expect(domain.deleteTask(member, task.task_id)).rejects.toMatchObject({ statusCode: 403 });

    const move = { column_id: second.column_id, position: 0, expected_version: task.version };
    const outcomes = await Promise.allSettled([
      domain.moveTask(member, task.task_id, move),
      domain.moveTask(member, task.task_id, move),
    ]);
    expect(outcomes.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(outcomes.find(({ status }) => status === "rejected")).toMatchObject({ reason: { statusCode: 409 } });
    expect((await domain.getBoard(member, project.project_id)).tasks).toMatchObject([
      { task_id: task.task_id, column_id: second.column_id, position: 0, version: 2 },
    ]);
  });

  it("creates project-only teams and keeps tasks within their member roster", async () => {
    const project = await domain.createProject(owner, {
      workspace_id: workspaceId, name: "Team scope", initial_team_name: "General",
    });
    const projectId = project.project_id;
    const team = await domain.createProjectTeam(owner, projectId, "Delivery");
    const board = await domain.getBoard(owner, projectId);
    const input = { column_id: board.columns[0]!.column_id, team_id: team.team_id, title: "Team-only task" };
    expect(team).toMatchObject({ project_id: projectId, workspace_id: workspaceId });
    expect((await domain.listTeams(owner, workspaceId)).some(({ team_id }) => team_id === team.team_id)).toBe(false);
    expect(await domain.getProject(member, projectId)).toMatchObject({ project_id: projectId });
    await expect(domain.createTask(owner, projectId, { ...input, assignee_id: member.member_id }))
      .rejects.toMatchObject({ statusCode: 422 });

    const other = await domain.createProject(owner, {
      workspace_id: workspaceId, name: "Other project", initial_team_name: "Other team",
    });
    await expect(domain.associateTeam(owner, other.project_id, team.team_id)).rejects.toMatchObject({ statusCode: 422 });

    await enrollFixture(team.team_id, member.member_id);
    const task = await domain.createTask(owner, projectId, { ...input, assignee_id: member.member_id });
    expect(await domain.getTask(member, task.task_id)).toMatchObject({ assignee_id: member.member_id });
    await expect(domain.getTask(viewer, task.task_id)).rejects.toMatchObject({ statusCode: 404 });
    await expect(collaboration.comments(viewer, task.task_id)).rejects.toMatchObject({ statusCode: 404 });
    expect(await domain.listTasks(viewer, projectId)).toEqual([]);
    await expect(domain.removeTeamMember(owner, team.team_id, member.member_id)).rejects.toMatchObject({ statusCode: 409 });

    await domain.updateTask(owner, task.task_id, { assignee_id: null, expected_version: task.version });
    await domain.removeTeamMember(owner, team.team_id, member.member_id);
    await expect(domain.getTask(member, task.task_id)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("repairs old project boards while retaining imported tasks and stable column IDs", async () => {
    const project = await domain.createProject(owner, {
      workspace_id: workspaceId, name: "Imported", initial_team_name: "Operations",
    });
    const secondary = (await domain.saveBoard(owner, project.project_id, undefined, "Secondary"))!;
    const secondaryColumn = (await domain.getBoard(owner, project.project_id, secondary.board_id)).columns[0]!.column_id;
    await Project.updateOne({ project_id: project.project_id }, { $unset: { primary_board_id: "", primary_columns: "" } });
    const base = { project_id: project.project_id, title: "Imported task", reporter_id: owner.member_id, team_id: project.team_ids[0]! };
    await Task.create([
      { ...base, task_id: "side-task", board_id: secondary.board_id, column_id: secondaryColumn, position: 0 },
      { ...base, task_id: "imported-task", board_id: "imported-board", column_id: "imported-column", position: 1 },
      { ...base, task_id: "another-task", board_id: "older-board", column_id: "other-column", position: 2 },
    ]);
    const snapshot = () => Task.find({ project_id: project.project_id })
      .select("task_id board_id column_id position -_id").sort({ position: 1 }).lean().exec();
    const before = await snapshot();
    const board = await domain.getBoard(owner, project.project_id);
    expect(board.board.board_id).toBe("imported-board");
    expect(board.columns.slice(0, 2).map((column) => column.column_id)).toEqual(["imported-column", "other-column"]);
    expect(board.tasks.map((task) => task.task_id)).toEqual(["imported-task", "another-task"]);
    const after = await snapshot();
    expect(after).toEqual(before.map((row) => row.task_id === "another-task" ? { ...row, board_id: "imported-board" } : row));
    expect(await domain.getBoard(owner, project.project_id)).toEqual(board);
    expect(await snapshot()).toEqual(after);
  });

  it("scopes additional boards and custom permissions to a private project", async () => {
    const project = await domain.createProject(owner, {
      workspace_id: workspaceId, name: "Private project", initial_team_name: "Research", visibility: "private",
    });
    const { project_id: projectId } = project;
    await expect(domain.getBoard(member, projectId)).rejects.toMatchObject({ statusCode: 404 });
    const role = await domain.saveProjectRole(owner, projectId, undefined, {
      name: "Column editor", permissions: ["manage_columns"],
    });
    await domain.setProjectMember(owner, projectId, member.member_id, role!.role_id);
    const primary = await domain.getBoard(member, projectId);
    expect(primary).toMatchObject({ can_manage: false, can_write: false, can_manage_columns: true });
    await expect(domain.saveBoard(member, projectId, undefined, "Restricted")).rejects.toMatchObject({ statusCode: 403 });

    const additional = await domain.saveBoard(owner, projectId, undefined, "Experiments");
    const column = await domain.createColumn(member, projectId, {
      name: "Verified", board_id: additional!.board_id, is_done: true,
    });
    const task = await domain.createTask(owner, projectId, {
      column_id: column.column_id, team_id: project.team_ids[0]!, title: "Secondary only",
    });
    await enrollFixture(project.team_ids[0]!, member.member_id);
    const second = await domain.getBoard(member, projectId, additional!.board_id);
    expect(second.columns).toContainEqual(column);
    expect(second.tasks).toMatchObject([{ task_id: task.task_id }]);
    expect((await domain.getBoard(owner, projectId)).tasks).toHaveLength(0);
    await expect(domain.moveTask(owner, task.task_id, {
      column_id: primary.columns[0]!.column_id, position: 0, expected_version: task.version,
    })).rejects.toMatchObject({ statusCode: 404 });
    await expect(domain.saveProjectRole(owner, projectId, role!.role_id, null)).rejects.toMatchObject({ statusCode: 409 });
    const comment = await collaboration.addComment(owner, task.task_id, "Owner's release note");
    await domain.setProjectMember(owner, projectId, member.member_id, "VIEWER");
    expect(await collaboration.comments(member, task.task_id))
      .toMatchObject([{ comment_id: comment.comment_id, content: "Owner's release note" }]);
    await expect(collaboration.addComment(member, task.task_id, "Viewer note")).rejects.toMatchObject({ statusCode: 403 });
    await domain.setProjectMember(owner, projectId, member.member_id, null);
    await expect(domain.getBoard(member, projectId, additional!.board_id)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("rechecks comment permission when a competing demotion commits first", async () => {
    const project = await domain.createProject(owner, {
      workspace_id: workspaceId, name: "Comment access", initial_team_name: "Design", visibility: "private",
    });
    const projectId = project.project_id;
    await domain.setProjectMember(owner, projectId, member.member_id, "MEMBER");
    await enrollFixture(project.team_ids[0]!, member.member_id);
    const board = await domain.getBoard(owner, projectId);
    const task = await domain.createTask(owner, projectId, {
      title: "Review brief", team_id: board.teams[0]!.team_id, column_id: board.columns[0]!.column_id,
    });
    const lockStarted = Promise.withResolvers<void>();
    const continueWrite = Promise.withResolvers<void>();
    const lockProject = permissions.lockProjectForPrisma;
    const lock = vi.spyOn(permissions, "lockProjectForPrisma").mockImplementationOnce(async (...args) => {
      lockStarted.resolve();
      await continueWrite.promise;
      await lockProject(...args);
    });
    const comment = collaboration.addComment(member, task.task_id, "In-flight comment");
    const result = comment.then(() => null, (error: unknown) => error);
    try {
      const first = await Promise.race([lockStarted.promise.then(() => "lock"), result]);
      expect(first).toBe("lock");
      await domain.setProjectMember(owner, projectId, member.member_id, "VIEWER");
      continueWrite.resolve();
      expect(await result).toMatchObject({ statusCode: 403 });
      expect(await collaboration.comments(member, task.task_id)).toEqual([]);
    } finally {
      continueWrite.resolve();
      lock.mockRestore();
      await result;
    }
  });
});
