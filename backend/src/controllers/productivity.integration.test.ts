import { Team } from "@/schemas/collections/team.schema.ts";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connectPrisma, disconnectPrisma } from "@/infrastructure/db/prisma.ts";
import { testDatabaseUri } from "@/infrastructure/db/test-database-uri.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace_membership.schema.ts";
import domain from "./domain.controller.ts";
import { getProjectPlanning, updateProjectPlanning } from "./planning.controller.ts";
import { productivityController } from "./productivity.controller.ts";

const uri = process.env.VYNZO_TEST_MONGODB_URI;
const owner = { member_id: "owner", email: "owner@example.test" };
const viewer = { member_id: "viewer", email: "viewer@example.test" };

describe.runIf(Boolean(uri))("project productivity persistence", () => {
  beforeAll(async () => {
    const databaseUri = testDatabaseUri(uri!, `vynzo_productivity_test_${randomUUID().replaceAll("-", "")}`);
    await mongoose.connect(databaseUri, { serverSelectionTimeoutMS: 5_000 });
    await connectPrisma(databaseUri);
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    await Workspace.create({ workspace_id: "workspace", name: "Studio", owner_member_id: owner.member_id });
    await WorkspaceMembership.create({ workspace_id: "workspace", member_id: viewer.member_id, role_code: "VIEWER" });
  }, 15_000);

  afterAll(async () => {
    await disconnectPrisma();
    if (mongoose.connection.readyState !== 1) return;
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("persists one-level subtasks, checklists and scoped attachment data", async () => {
    const project = await domain.createProject(owner, {
      workspace_id: "workspace", name: "Release two", initial_team_name: "Engineering",
    });
    const board = await domain.getBoard(owner, project.project_id);
    const input = { team_id: board.teams[0]!.team_id, column_id: board.columns[0]!.column_id };
    await Team.updateOne({ team_id: input.team_id }, { $push: { member_ids: { member_id: viewer.member_id, role: "TEAM_MEMBER" } } });
    const parent = await domain.createTask(owner, project.project_id, { ...input, title: "Release" });
    const child = await domain.createTask(owner, project.project_id, {
      ...input, title: "Smoke test", parent_task_id: parent.task_id,
    });
    await expect(domain.createTask(owner, project.project_id, {
      ...input, title: "Unsupported level", parent_task_id: child.task_id,
    })).rejects.toMatchObject({ statusCode: 422 });
    await expect(domain.deleteTask(owner, parent.task_id)).rejects.toMatchObject({ statusCode: 409 });

    const item = await productivityController.createChecklistItem(owner, child.task_id, "Check navigation");
    await productivityController.updateChecklistItem(owner, child.task_id, item.item_id, { done: true });
    expect(await productivityController.listChecklist(viewer, child.task_id)).toEqual([
      { item_id: item.item_id, title: item.title, done: true },
    ]);
    await expect(productivityController.deleteChecklistItem(viewer, child.task_id, item.item_id))
      .rejects.toMatchObject({ statusCode: 403 });
    await expect(productivityController.updateChecklistItem(owner, parent.task_id, item.item_id, { done: false }))
      .rejects.toMatchObject({ statusCode: 404 });
    await productivityController.updateChecklistItem(owner, child.task_id, item.item_id, { done: false });
    expect(await productivityController.listChecklist(owner, child.task_id)).toEqual([{ ...item, done: false }]);

    const bytes = Buffer.from("%PDF-1.7\n");
    const attachment = await productivityController.addAttachment(owner, child.task_id, {
      name: "Notes.pdf", content_type: "application/pdf", data: bytes.toString("base64"),
    });
    expect((await productivityController.downloadAttachment(viewer, child.task_id, attachment.attachment_id)).bytes)
      .toEqual(bytes);
    await expect(productivityController.downloadAttachment(viewer, parent.task_id, attachment.attachment_id))
      .rejects.toMatchObject({ statusCode: 404 });
    await productivityController.removeAttachment(owner, child.task_id, attachment.attachment_id);
    expect(await productivityController.listAttachments(owner, child.task_id)).toEqual([]);
    await productivityController.deleteChecklistItem(owner, child.task_id, item.item_id);
    expect(await productivityController.listChecklist(owner, child.task_id)).toEqual([]);
  });

  it("scopes personal views and rejects stale planning writes", async () => {
    const project = await domain.createProject(owner, {
      workspace_id: "workspace", name: "Release three", initial_team_name: "Design",
    });
    const saved = await productivityController.createView(owner, project.project_id, "Urgent", { priority: "high" });
    expect(await productivityController.listViews(viewer, project.project_id)).toEqual([]);
    expect(await productivityController.listViews(owner, project.project_id)).toEqual([saved]);
    await expect(productivityController.updateView(viewer, project.project_id, saved.view_id, "Renamed", {}))
      .rejects.toMatchObject({ statusCode: 404 });
    await productivityController.updateView(owner, project.project_id, saved.view_id, "Renamed", {});
    expect(await productivityController.listViews(owner, project.project_id))
      .toEqual([{ view_id: saved.view_id, name: "Renamed", filters: {} }]);
    await productivityController.deleteView(owner, project.project_id, saved.view_id);
    expect(await productivityController.listViews(owner, project.project_id)).toEqual([]);

    const change = { action: "save_sprint", sprint: {
      sprint_id: "sprint", name: "First sprint", start: "2026-12-01", end: "2026-12-10", status: "planned",
    } } as const;
    await expect(updateProjectPlanning(viewer, project.project_id, 0, change)).rejects.toMatchObject({ statusCode: 403 });
    await updateProjectPlanning(owner, project.project_id, 0, change);
    expect((await getProjectPlanning(viewer, project.project_id)).plan).toMatchObject({
      revision: 1, sprints: [change.sprint],
    });
    await expect(updateProjectPlanning(owner, project.project_id, 0, change)).rejects.toMatchObject({ statusCode: 409 });
    const renamed = { ...change, sprint: { ...change.sprint, name: "Renamed sprint" } };
    await expect(updateProjectPlanning(owner, project.project_id, 1, renamed)).resolves.toMatchObject({
      revision: 2, sprints: [renamed.sprint],
    });
  });
});
