import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongoose";
import { ProjectActivity } from "@/schemas/collections/collaboration.schema.ts";
import { Project } from "@/schemas/collections/project.schema.ts";
import { ProjectMembership } from "@/schemas/collections/project_membership.schema.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import { Team } from "@/schemas/collections/team.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace_membership.schema.ts";
import type { IProject, ProjectBoard, ProjectColumn, ProjectRecord, ProjectRole } from "@/schemas/types/project.types.ts";
import type { TaskRecord } from "@/schemas/types/task.types.ts";
import type { TeamRecord } from "@/schemas/types/team.types.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { projectTransaction as transaction, type NoticeIntent } from "@/shared/realtime/project-events.ts";
import identityController from "./identity.controller.ts";
import projectController from "./project.controller.ts";
import { managerRoles, projectPrivileges, writerRoles } from "./project-permissions.ts";
import { findMentionIds } from "./productivity.rules.ts";
import taskController from "./task.controller.ts";
import teamController from "./team.controller.ts";

type Access = {
  project: IProject;
  can_manage: boolean;
  can_write: boolean;
  can_delete_tasks: boolean;
  can_manage_columns: boolean;
};
type ProjectDates = Pick<ProjectRecord, "start_date" | "target_date">;
type ProjectDetails = Partial<Pick<ProjectRecord, "name" | "description" | "visibility">>;
type ProjectPatch = ProjectDetails & { start_date?: Date | null; target_date?: Date | null };
type ColumnPatch = Partial<Pick<ProjectColumn, "name" | "is_done">>;
type TaskDetails = Pick<TaskRecord, "title" | "description" | "priority" | "team_id" | "assignee_id" | "start_date" | "due_date" | "labels">;
type TaskPatch = Partial<Omit<TaskDetails, "assignee_id" | "start_date" | "due_date">> & {
  assignee_id?: string | null;
  start_date?: Date | null;
  due_date?: Date | null;
  expected_version: number;
};
type TaskCreation = Pick<TaskRecord, "column_id" | "team_id" | "title"> &
  Partial<TaskDetails & Pick<TaskRecord, "parent_task_id">>;
type TeamRole = TeamRecord["member_ids"][number]["role"];

const app_name = "vynzo";
const projectRoles = ["PROJECT_MANAGER", "MEMBER", "VIEWER"];
const activeTasks = { status: "active", deleted_at: null } as const;

const missing = (resource: string) => new AppError(404, "not_found", `${resource} not found`);
const conflict = (message: string) => new AppError(409, "conflict", message);
const invalid = (message: string) => new AppError(422, "validation_error", message);
const forbidden = () => new AppError(403, "forbidden", "Insufficient permissions");

const defaultColumns = (boardId: string, existingIds: string[] = []): ProjectColumn[] => {
  const names = ["To Do", "In Progress", "Review", "Done"];
  return Array.from({ length: Math.max(names.length, existingIds.length) }, (_, position) => ({
    column_id: existingIds[position] ?? `${boardId}:${position}`,
    name: names[position] ?? `Imported column ${position + 1}`,
    position,
    is_done: position === 3,
  }));
};

const publicProject = ({ project_id, workspace_id, name, description, status, visibility, start_date, target_date, owner_member_id, team_ids, primary_board_id }: IProject): ProjectRecord => ({
  app_name,
  project_id,
  workspace_id,
  name,
  status,
  visibility,
  owner_member_id,
  team_ids,
  ...(description !== undefined ? { description } : {}),
  ...(start_date ? { start_date } : {}),
  ...(target_date ? { target_date } : {}),
  ...(primary_board_id ? { primary_board_id } : {}),
});

function taskNotices(task: TaskRecord, actorId: string, mode: "assigned" | "updated" | "moved"): NoticeIntent[] {
  const notices: NoticeIntent[] = [];
  if (task.assignee_id && task.assignee_id !== actorId) {
    notices.push({ memberId: task.assignee_id, title: `Task ${mode}: ${task.title}` });
  }
  if (mode !== "moved" && task.description) {
    for (const memberId of findMentionIds(task.description)) {
      if (memberId !== actorId && memberId !== task.assignee_id) {
        notices.push({ memberId, title: "You were mentioned on a task", dedupeKey: `description:${task.task_id}:mention` });
      }
    }
  }
  return notices;
}

function assertDateOrder(start?: Date | null, end?: Date | null) {
  if (start && end && start > end) throw invalid("Start date must be on or before the end date");
}

class DomainController {
  private async workspaceAccess(workspaceId: string, memberId: string, session?: ClientSession) {
    const workspace = await Workspace.findOne({ workspace_id: workspaceId, app_name, status: "active" })
      .session(session ?? null).lean().exec();
    if (!workspace) throw missing("Workspace");
    if (workspace.owner_member_id === memberId) return { workspace, role: "OWNER" };
    const membership = await WorkspaceMembership.findOne({ workspace_id: workspaceId, member_id: memberId, status: "active" })
      .session(session ?? null).lean().exec();
    if (!membership) throw missing("Workspace");
    return { workspace, role: membership.role_code };
  }

  async requireWorkspaceMember(workspaceId: string, memberId: string) {
    return (await this.workspaceAccess(workspaceId, memberId)).workspace;
  }

  private async projectAccess(projectId: string, memberId: string, session?: ClientSession): Promise<Access> {
    const project = await projectController.findProject(projectId, session);
    if (!project || project.status !== "active") throw missing("Project");
    const { role } = await this.workspaceAccess(project.workspace_id, memberId, session);
    const membership = await ProjectMembership.findOne({
      project_id: projectId,
      member_id: memberId,
      status: "active",
      explicit_access: true,
    }).session(session ?? null).lean().exec();
    return { project, ...projectPrivileges(project, memberId, role, membership?.role_code) };
  }

  async requireProjectWrite(projectId: string, memberId: string, session?: ClientSession) {
    const access = await this.projectAccess(projectId, memberId, session);
    if (!access.can_write) throw forbidden();
    return access.project;
  }

  async requireProjectManager(projectId: string, memberId: string, session?: ClientSession) {
    const access = await this.projectAccess(projectId, memberId, session);
    if (!access.can_manage) throw forbidden();
    return access.project;
  }

  private async lockProject(projectId: string, session: ClientSession) {
    await Project.updateOne({ project_id: projectId, status: "active" }, { $inc: { board_revision: 1 } }, { session });
  }

  private async ensureBoard(project: IProject, session: ClientSession) {
    if (project.primary_board_id && project.primary_columns?.length) {
      return { boardId: project.primary_board_id, columns: project.primary_columns };
    }

    const legacyTasks = {
      project_id: project.project_id, ...activeTasks,
      board_id: { $nin: (project.additional_boards ?? []).map(({ board_id }) => board_id) },
    };
    const tasks = await Task.find(legacyTasks)
      .sort({ position: 1, task_id: 1 }).select("board_id column_id").session(session).lean().exec();
    const boardId = project.primary_board_id ?? tasks[0]?.board_id ?? randomUUID();
    const columns = defaultColumns(boardId, [...new Set(tasks.map((task) => task.column_id).filter(Boolean))]);
    await Project.updateOne(
      { project_id: project.project_id },
      { $set: { primary_board_id: boardId, primary_columns: columns } },
      { session },
    );
    await Task.updateMany(
      { ...legacyTasks, board_id: { ...legacyTasks.board_id, $ne: boardId } },
      { $set: { board_id: boardId } },
      { session },
    );
    return { boardId, columns };
  }

  private async findBoard(
    project: IProject,
    session: ClientSession,
    selection: { boardId?: string; columnId?: string } = {},
  ): Promise<ProjectBoard> {
    const secondary = project.additional_boards?.find((board) => !board.archived && (
      selection.boardId ? board.board_id === selection.boardId
        : Boolean(selection.columnId && board.columns.some((column) => column.column_id === selection.columnId))
    ));
    if (secondary) return secondary;
    const { boardId, columns } = await this.ensureBoard(project, session);
    if (selection.boardId && selection.boardId !== boardId) throw missing("Board");
    if (selection.columnId) this.column(columns, selection.columnId);
    return { board_id: boardId, name: project.name, columns };
  }

  private async saveColumns(project: IProject, board: ProjectBoard, columns: ProjectColumn[], session: ClientSession) {
    if (project.additional_boards?.some(({ board_id }) => board_id === board.board_id)) {
      await Project.updateOne(
        { project_id: project.project_id, "additional_boards.board_id": board.board_id },
        { $set: { "additional_boards.$.columns": columns } },
        { session },
      );
    } else {
      await Project.updateOne({ project_id: project.project_id }, { $set: { primary_columns: columns } }, { session });
    }
  }

  private async activeTeam(project: { workspace_id: string; project_id?: string }, teamId: string, session: ClientSession) {
    const team = await Team.findOneAndUpdate(
      { app_name, team_id: teamId, workspace_id: project.workspace_id, status: "active",
        $or: [{ project_id: null }, ...(project.project_id ? [{ project_id: project.project_id }] : [])] },
      { $inc: { association_revision: 1 } },
      { returnDocument: "after", lean: true, session },
    ).exec();
    if (!team) throw invalid("Team is not eligible for this project");
    return team;
  }

  private async claimTeam(project: { project_id: string; workspace_id: string }, teamId: string, session: ClientSession) {
    const team = await this.activeTeam(project, teamId, session);
    if (await Project.exists({
      app_name, workspace_id: project.workspace_id, project_id: { $ne: project.project_id }, team_ids: teamId,
    }).session(session)) throw conflict("Team already belongs to another project");
    if (!team.member_ids.some((member) => member.role === "TEAM_LEAD")) {
      throw invalid("Choose a team with a team lead");
    }
    if (!team.project_id) await Team.updateOne({ app_name, team_id: teamId }, { $set: { project_id: project.project_id } }, { session });
    return team;
  }

  private async eligibleTeam(project: IProject, teamId: string, session: ClientSession) {
    if (!project.team_ids.includes(teamId)) throw invalid("Team is not eligible for this project");
    return this.activeTeam(project, teamId, session);
  }

  async taskTeamIds(project: Pick<IProject, "workspace_id" | "project_id" | "team_ids">, memberId: string, session?: ClientSession) {
    return Team.distinct("team_id", {
      app_name, workspace_id: project.workspace_id, status: "active", team_id: { $in: project.team_ids },
      $or: [{ project_id: null }, { project_id: project.project_id }],
      "member_ids.member_id": memberId,
    }).session(session ?? null).exec();
  }

  private assertTeamMember(team: Pick<TeamRecord, "member_ids">, memberId: string) {
    if (!team.member_ids.some((member) => member.member_id === memberId)) throw missing("Task");
  }

  private async assertAssignee(project: IProject, team: TeamRecord, memberId: string | undefined, session: ClientSession) {
    if (!memberId) return;
    if (!team.member_ids.some((member) => member.member_id === memberId)) {
      throw invalid("Assignee must be an active team member with project access");
    }
    try {
      await this.projectAccess(project.project_id, memberId, session);
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 404) {
        throw invalid("Assignee must be an active team member with project access");
      }
      throw error;
    }
  }

  private column(columns: ProjectColumn[], columnId: string) {
    const column = columns.find(({ column_id }) => column_id === columnId);
    if (!column) throw missing("Column");
    return column;
  }

  async getTask(actor: Actor, taskId: string, write = false) {
    const task = await taskController.findTask(taskId);
    if (!task || task.deleted_at || task.status !== "active") throw missing("Task");
    const access = await this.projectAccess(task.project_id, actor.member_id);
    if (!(await this.taskTeamIds(access.project, actor.member_id)).includes(task.team_id)) throw missing("Task");
    if (write && !access.can_write) throw forbidden();
    return task;
  }

  async canCreateProject(actor: Actor, workspaceId: string, session?: ClientSession) {
    const { role } = await this.workspaceAccess(workspaceId, actor.member_id, session);
    if (managerRoles.includes(role)) return true;
    if (!writerRoles.includes(role)) return false;
    const grants = await ProjectMembership.distinct("project_id", {
      workspace_id: workspaceId, member_id: actor.member_id, role_code: "PROJECT_MANAGER", status: "active", explicit_access: true,
    }).session(session ?? null).exec();
    return Boolean(await Project.exists({ app_name, workspace_id: workspaceId, status: "active", project_id: { $in: grants } })
      .session(session ?? null));
  }

  async createProject(actor: Actor, input: ProjectDetails & ProjectDates & {
    workspace_id: string;
    name: string;
    initial_team_name?: string;
    initial_team_id?: string;
  }) {
    const { workspace_id, initial_team_name, initial_team_id, ...details } = input;
    if (Boolean(initial_team_id) === Boolean(initial_team_name)) throw invalid("Choose one initial team");
    assertDateOrder(details.start_date, details.target_date);
    const projectId = randomUUID();
    const boardId = randomUUID();
    const project = await transaction(async (session) => {
      if (!await this.canCreateProject(actor, workspace_id, session)) throw forbidden();
      const { workspace } = await this.workspaceAccess(workspace_id, actor.member_id, session);
      const team = initial_team_id
        ? await this.claimTeam({ workspace_id, project_id: projectId }, initial_team_id, session)
        : await teamController.createTeam({
            app_name, workspace_id, project_id: projectId, team_id: randomUUID(), name: initial_team_name!,
            member_ids: [{ member_id: actor.member_id, role: "TEAM_LEAD" }],
          }, session);

      const created = await projectController.createProject({
        ...details,
        project_id: projectId,
        app_name,
        workspace_id,
        visibility: details.visibility ?? "workspace",
        owner_member_id: actor.member_id,
        team_ids: [team.team_id],
        primary_board_id: boardId,
        primary_columns: defaultColumns(boardId),
      }, session);
      const creator = (await identityController.resolveMembers([actor.member_id], session)).get(actor.member_id);
      await ProjectMembership.updateOne(
        { app_name, workspace_id, project_id: projectId, member_id: actor.member_id },
        { $set: { workspace_name: workspace.name, project_name: created.name,
          member_name: actor.name ?? creator?.name ?? "Project owner",
          role_code: "PROJECT_MANAGER", explicit_access: true, status: "active" } },
        { upsert: true, session },
      );
      await ProjectActivity.create([{
        event_id: randomUUID(), workspace_id, project_id: projectId, type: "project.created",
        resource_id: projectId, actor_id: actor.member_id, occurred_at: new Date(),
      }], { session });
      return created;
    });
    return publicProject(project);
  }

  async listProjects(actor: Actor, workspaceId: string) {
    const { role } = await this.workspaceAccess(workspaceId, actor.member_id);
    const projects = await projectController.listProjects(workspaceId);
    if (["OWNER", "ADMIN"].includes(role)) return projects.map(publicProject);
    const grants = await ProjectMembership.find({ workspace_id: workspaceId, member_id: actor.member_id, status: "active", explicit_access: true })
      .select("project_id").lean().exec();
    const privateIds = new Set(grants.map((grant) => grant.project_id));
    return projects.filter((project) => project.visibility !== "private" || project.owner_member_id === actor.member_id || privateIds.has(project.project_id))
      .map(publicProject);
  }

  private async workSnapshot(actor: Actor, projects: IProject[]) {
    const workflow = await Promise.all(projects.map(async (project) => {
      const repaired = project.primary_board_id && project.primary_columns?.length
        ? null
        : await this.getBoard(actor, project.project_id);
      return {
        project,
        boards: [
          { board_id: repaired?.board.board_id ?? project.primary_board_id,
            name: project.name, columns: repaired?.columns ?? project.primary_columns ?? [] },
          ...(project.additional_boards ?? []).filter((board) => !board.archived),
        ],
      };
    }));
    const buckets = workflow.flatMap(({ project, boards }) => boards.flatMap((board) =>
      board.columns.map((column) => ({
        project_id: project.project_id, board_id: board.board_id, board_name: board.name,
        column_id: column.column_id, name: column.name, completed: Boolean(column.is_done), count: 0,
      }))));
    const bucketKey = ({ project_id, board_id, column_id }: { project_id: string; board_id?: string | undefined; column_id: string }) =>
      JSON.stringify([project_id, board_id, column_id]);
    const byColumn = new Map(buckets.map((bucket) => [bucketKey(bucket), bucket]));
    const scopes = await Promise.all(projects.map(async (project) => ({
      project_id: project.project_id, team_id: { $in: await this.taskTeamIds(project, actor.member_id) },
    })));
    const rows = scopes.length ? await Task.find({ app_name, $or: scopes, ...activeTasks })
      .select("task_id project_id board_id column_id team_id title assignee_id due_date updated_date parent_task_id -_id")
      .sort({ updated_date: -1, task_id: 1 }).lean().exec() : [];
    const visible = rows.flatMap((task) => {
      const bucket = byColumn.get(bucketKey(task));
      return bucket ? [{ task, bucket }] : [];
    });
    const parents = new Set(visible.flatMap(({ task }) => task.parent_task_id ? [task.parent_task_id] : []));
    const names = new Map(visible.map(({ task }) => [task.task_id, task.title]));
    const projectNames = new Map(projects.map((project) => [project.project_id, project.name]));
    const today = new Date().toISOString().slice(0, 10);
    const tasks = visible.map(({ task, bucket }) => {
      const leaf = !parents.has(task.task_id);
      if (leaf) bucket.count += 1;
      return {
        ...task, project_name: projectNames.get(task.project_id), column_name: bucket.name,
        completed: bucket.completed, leaf, parent_title: task.parent_task_id ? names.get(task.parent_task_id) : undefined,
        overdue: !bucket.completed && Boolean(task.due_date && task.due_date.toISOString().slice(0, 10) < today),
      };
    });
    return { buckets, tasks };
  }

  async projectOverview(actor: Actor, projectId: string) {
    const { project } = await this.projectAccess(projectId, actor.member_id);
    const { buckets, tasks } = await this.workSnapshot(actor, [project]);
    const leaves = tasks.filter((task) => task.leaf);
    const overdue = leaves.filter((task) => task.overdue);
    return {
      project: publicProject(project), statusBuckets: buckets,
      total: leaves.length, completed: leaves.filter((task) => task.completed).length,
      overdueCount: overdue.length, overdue: overdue.slice(0, 10), recent: tasks.slice(0, 10),
    };
  }

  async teamWork(actor: Actor, workspaceId: string, teamId: string, filters: {
    after?: string | undefined;
    project?: string | undefined;
    status?: "open" | "done" | undefined;
    assignee?: string | undefined;
    due?: "overdue" | "scheduled" | "unscheduled" | undefined;
  }) {
    const accessible = await this.listProjects(actor, workspaceId);
    const team = await Team.findOne({
      app_name, workspace_id: workspaceId, team_id: teamId, status: "active", "member_ids.member_id": actor.member_id,
    }).select("project_id").lean().exec();
    if (!team) throw missing("Team");
    const permittedProjects = accessible.filter(({ project_id }) =>
      (!filters.project || project_id === filters.project) && (!team.project_id || project_id === team.project_id));
    if (filters.project && !permittedProjects.length) throw missing("Team");
    const projects = await Project.find({
      app_name, workspace_id: workspaceId, status: "active", team_ids: teamId,
      project_id: { $in: permittedProjects.map(({ project_id }) => project_id) },
    }).lean().exec();
    if (filters.project && !projects.length) throw missing("Team");
    const { tasks } = await this.workSnapshot(actor, projects);
    const work = tasks.filter((task) => task.team_id === teamId);
    const leaves = work.filter((task) => task.leaf);
    const limit = 50;
    const matched = work.filter((task) =>
      (!filters.after || task.task_id > filters.after) &&
      (!filters.status || task.completed === (filters.status === "done")) &&
      (!filters.assignee || (filters.assignee === "unassigned" ? !task.assignee_id : task.assignee_id === filters.assignee)) &&
      (!filters.due || (filters.due === "overdue" ? task.overdue : Boolean(task.due_date) === (filters.due === "scheduled"))),
    ).sort((left, right) => left.task_id < right.task_id ? -1 : left.task_id > right.task_id ? 1 : 0);
    return {
      total: leaves.length, completed: leaves.filter((task) => task.completed).length,
      tasks: matched.slice(0, limit), next: matched.length > limit ? matched[limit - 1]!.task_id : null,
    };
  }

  async getProject(actor: Actor, projectId: string) {
    return publicProject((await this.projectAccess(projectId, actor.member_id)).project);
  }

  async updateProject(actor: Actor, projectId: string, patch: ProjectPatch) {
    const project = await transaction(async (session, record) => {
      const current = await this.requireProjectManager(projectId, actor.member_id, session);
      assertDateOrder(
        patch.start_date === undefined ? current.start_date : patch.start_date,
        patch.target_date === undefined ? current.target_date : patch.target_date,
      );
      const updated = await projectController.updateProject(projectId, patch, session);
      if (!updated) throw missing("Project");
      if (patch.name !== undefined) {
        await ProjectMembership.updateMany({ project_id: projectId }, { $set: { project_name: patch.name } }, { session });
      }
      record(current.workspace_id, { projectId, type: "project.updated", resourceId: projectId, actorId: actor.member_id });
      return updated;
    });
    return publicProject(project);
  }

  async archiveProject(actor: Actor, projectId: string) {
    const project = await transaction(async (session, record) => {
      const current = await this.requireProjectManager(projectId, actor.member_id, session);
      const updated = await projectController.updateProject(projectId, { status: "archived" }, session);
      if (!updated) throw missing("Project");
      await Workspace.updateOne(
        { workspace_id: current.workspace_id, total_projects: { $gt: 0 } },
        { $inc: { total_projects: -1 } },
        { session },
      );
      record(current.workspace_id, { projectId, type: "project.archived", resourceId: projectId, actorId: actor.member_id });
      return updated;
    });
    return publicProject(project);
  }

  async listProjectMembers(actor: Actor, projectId: string) {
    const project = await this.requireProjectManager(projectId, actor.member_id);
    return ProjectMembership.find({ project_id: projectId, workspace_id: project.workspace_id, status: "active", explicit_access: true })
      .select("member_id member_name role_code -_id").sort({ member_name: 1 }).lean().exec();
  }

  async setProjectMember(actor: Actor, projectId: string, memberId: string, role: string | null) {
    await transaction(async (session, record) => {
      const project = await this.requireProjectManager(projectId, actor.member_id, session);
      if (project.owner_member_id === memberId) throw conflict("The project owner already has access");
      const { workspace } = await this.workspaceAccess(project.workspace_id, actor.member_id, session);
      await this.lockProject(projectId, session);
      record(project.workspace_id, { projectId, type: "project.membership.changed", resourceId: memberId, actorId: actor.member_id });
      if (!role) {
        await ProjectMembership.updateOne(
          { project_id: projectId, member_id: memberId, explicit_access: true },
          { $set: { status: "removed" } },
          { session },
        );
        return;
      }
      const customRole = project.custom_roles?.find(({ role_id }) => role_id === role);
      if (!projectRoles.includes(role) && !customRole) throw invalid("Choose a role defined in this project");
      const target = await this.workspaceAccess(project.workspace_id, memberId, session);
      if (!writerRoles.includes(target.role) && role !== "VIEWER" && (!customRole || customRole.permissions.length > 0)) {
        throw invalid("Workspace viewers can only receive viewer access");
      }
      const member = (await identityController.resolveMembers([memberId], session)).get(memberId);
      await ProjectMembership.updateOne(
        { app_name, workspace_id: project.workspace_id, project_id: projectId, member_id: memberId },
        { $set: {
          workspace_name: workspace.name,
          project_name: project.name,
          member_name: member?.name ?? "Unknown",
          role_code: role,
          status: "active",
          explicit_access: true,
        } },
        { upsert: true, session },
      );
    });
  }

  async listProjectRoles(actor: Actor, projectId: string) {
    const project = await this.requireProjectManager(projectId, actor.member_id);
    return project.custom_roles ?? [];
  }

  async saveProjectRole(actor: Actor, projectId: string, roleId: string | undefined, input: Omit<ProjectRole, "role_id"> | null) {
    const id = roleId ?? randomUUID();
    const result = await transaction(async (session, record) => {
      const project = await this.requireProjectManager(projectId, actor.member_id, session);
      await this.lockProject(projectId, session);
      const roles = project.custom_roles ?? [];
      if (roleId && !roles.some(({ role_id }) => roleId === role_id)) throw missing("Project role");
      let next = roles.filter(({ role_id }) => role_id !== id);
      const role = input ? { role_id: id, name: input.name, permissions: [...new Set(input.permissions)] } : null;
      if (role) {
        if (next.length >= 30) throw invalid("A project supports up to 30 custom roles");
        if (next.some(({ name }) => name.toLowerCase() === role.name.toLowerCase())) {
          throw conflict("A role with this name already exists");
        }
        next = [...next, role];
      } else if (await ProjectMembership.exists({ project_id: projectId, role_code: id, status: "active" }).session(session)) {
        throw conflict("Reassign members before deleting their role");
      }
      await Project.updateOne({ project_id: projectId }, { $set: { custom_roles: next } }, { session });
      record(project.workspace_id, { projectId, type: "project.permissions.changed", resourceId: id, actorId: actor.member_id });
      return role;
    });
    return result;
  }

  async listBoards(actor: Actor, projectId: string) {
    const { project } = await this.projectAccess(projectId, actor.member_id);
    const primaryId = project.primary_board_id ?? (await this.getBoard(actor, projectId)).board.board_id;
    const boards = (project.additional_boards ?? []).filter((board) => !board.archived);
    return [
      { board_id: primaryId, name: project.name, is_primary: true },
      ...boards.map(({ board_id, name }) => ({ board_id, name, is_primary: false })),
    ];
  }

  async saveBoard(actor: Actor, projectId: string, boardId: string | undefined, name: string | null) {
    const id = boardId ?? randomUUID();
    const result = await transaction(async (session, record) => {
      const project = await this.requireProjectManager(projectId, actor.member_id, session);
      await this.lockProject(projectId, session);
      await this.ensureBoard(project, session);
      if (id === project.primary_board_id) throw conflict("Manage the primary board through the project");
      const boards = project.additional_boards ?? [];
      const existing = boards.find((board) => board.board_id === id && !board.archived);
      if (boardId && !existing) throw missing("Board");
      if (name && boards.some((board) => !board.archived && board.board_id !== id && board.name.toLowerCase() === name.toLowerCase())) {
        throw conflict("A board with this name already exists");
      }
      record(project.workspace_id, { projectId, type: name ? "board.updated" : "board.archived", resourceId: id, actorId: actor.member_id });
      if (!name) {
        if (await Task.exists({ project_id: projectId, board_id: id, ...activeTasks }).session(session)) {
          throw conflict("Remove all active tasks before archiving this board");
        }
        await Project.updateOne(
          { project_id: projectId, "additional_boards.board_id": id },
          { $set: { "additional_boards.$.archived": true } },
          { session },
        );
        return null;
      }
      if (existing) {
        await Project.updateOne(
          { project_id: projectId, "additional_boards.board_id": id },
          { $set: { "additional_boards.$.name": name } },
          { session },
        );
      } else {
        if (boards.length >= 30) throw invalid("A project supports up to 30 additional boards");
        await Project.updateOne(
          { project_id: projectId },
          { $push: { additional_boards: { board_id: id, name, columns: defaultColumns(id) } } },
          { session },
        );
      }
      return { board_id: id, name, is_primary: false };
    });
    return result;
  }

  async getBoard(actor: Actor, projectId: string, boardId?: string) {
    const access = await this.projectAccess(projectId, actor.member_id);
    const { project } = access;
    const secondary = boardId ? project.additional_boards?.find((board) => board.board_id === boardId && !board.archived) : undefined;
    if (boardId && boardId !== project.primary_board_id && !secondary) throw missing("Board");
    const board = secondary ?? (project.primary_board_id && project.primary_columns?.length
      ? { board_id: project.primary_board_id, name: project.name, columns: project.primary_columns }
      : await transaction(async (session) => {
        const current = (await this.projectAccess(projectId, actor.member_id, session)).project;
        await this.lockProject(projectId, session);
        return this.findBoard(current, session);
      }));
    const [teamIds, teams] = await Promise.all([
      this.taskTeamIds(project, actor.member_id),
      this.teamsForProject(project),
    ]);
    const tasks = await taskController.listTasks(projectId, board.board_id, teamIds);
    return {
      board: { board_id: board.board_id, project_id: projectId, name: board.name },
      columns: [...board.columns].sort((left, right) => left.position - right.position)
        .map((column) => ({ ...column, board_id: board.board_id, project_id: projectId })),
      tasks,
      teams: teams.filter((team) => teamIds.includes(team.team_id)),
      can_manage: access.can_manage,
      can_write: access.can_write && teamIds.length > 0,
      can_delete_tasks: access.can_delete_tasks,
      can_manage_columns: access.can_manage_columns,
    };
  }

  async createColumn(actor: Actor, projectId: string, input: { name: string; is_done?: boolean; board_id?: string }) {
    const result = await transaction(async (session, record) => {
      const access = await this.projectAccess(projectId, actor.member_id, session);
      if (!access.can_manage_columns) throw forbidden();
      const { project } = access;
      await this.lockProject(projectId, session);
      const board = await this.findBoard(project, session, input.board_id ? { boardId: input.board_id } : {});
      const { columns } = board;
      if (columns.length >= 100) throw invalid("A board supports up to 100 columns");
      const column = { column_id: randomUUID(), name: input.name, position: columns.length, is_done: input.is_done ?? false };
      await this.saveColumns(project, board, [...columns, column], session);
      record(project.workspace_id, { projectId, type: "column.created", resourceId: column.column_id, actorId: actor.member_id });
      return { ...column, board_id: board.board_id, project_id: projectId };
    });
    return result;
  }

  async changeColumn(actor: Actor, columnId: string, change: ColumnPatch | { position: number } | null) {
    const result = await transaction(async (session, record) => {
      const owner = await Project.findOne({
        status: "active",
        $or: [{ "primary_columns.column_id": columnId }, { "additional_boards.columns.column_id": columnId }],
      })
        .select("project_id").session(session).lean().exec();
      if (!owner) throw missing("Column");
      const access = await this.projectAccess(owner.project_id, actor.member_id, session);
      if (!access.can_manage_columns) throw forbidden();
      const { project } = access;
      await this.lockProject(project.project_id, session);
      const board = await this.findBoard(project, session, { columnId });
      const { columns } = board;
      const column = this.column(columns, columnId);
      const otherColumns = columns.filter(({ column_id }) => column_id !== columnId);
      if (!change) {
        if (!otherColumns.length) throw conflict("Cannot remove the last column");
        if (await Task.exists({ project_id: project.project_id, column_id: columnId, ...activeTasks }).session(session)) {
          throw conflict("Move active tasks out of this column before deleting it");
        }
      } else {
        const position = "position" in change ? change.position : column.position;
        if (position >= columns.length) throw invalid("Column position is out of range");
        const updated = "position" in change ? column : { ...column, ...change };
        otherColumns.splice(position, 0, updated);
      }
      const next = otherColumns.map((item, position) => ({ ...item, position }));
      await this.saveColumns(project, board, next, session);
      record(project.workspace_id, { projectId: project.project_id, type: change ? "column.updated" : "column.deleted", resourceId: columnId, actorId: actor.member_id });
      return {
        projectId: project.project_id,
        column: next.find(({ column_id }) => column_id === columnId),
        boardId: board.board_id,
      };
    });
    return result.column ? { ...result.column, board_id: result.boardId, project_id: result.projectId } : null;
  }

  async createTeam(actor: Actor, workspaceId: string, name: string, description?: string) {
    return transaction(async (session) => {
      const { role } = await this.workspaceAccess(workspaceId, actor.member_id, session);
      if (!managerRoles.includes(role)) throw forbidden();
      return teamController.createTeam({
        team_id: randomUUID(),
        app_name,
        workspace_id: workspaceId,
        name,
        ...(description !== undefined ? { description } : {}),
        member_ids: [{ member_id: actor.member_id, role: "TEAM_LEAD" }],
      }, session);
    });
  }

  async createProjectTeam(actor: Actor, projectId: string, name: string, description?: string) {
    return transaction(async (session, record) => {
      const project = await this.requireProjectManager(projectId, actor.member_id, session);
      await this.lockProject(projectId, session);
      const team = await teamController.createTeam({
        app_name, workspace_id: project.workspace_id, project_id: projectId, team_id: randomUUID(), name,
        ...(description !== undefined ? { description } : {}),
        member_ids: [{ member_id: actor.member_id, role: "TEAM_LEAD" }],
      }, session);
      await projectController.addProjectTeam(projectId, team.team_id, session);
      record(project.workspace_id, { projectId, type: "project.teams.changed", resourceId: team.team_id, actorId: actor.member_id });
      return team;
    });
  }

  async listTeams(actor: Actor, workspaceId: string) {
    await this.workspaceAccess(workspaceId, actor.member_id);
    return teamController.listTeams(workspaceId);
  }

  private async manageTeam(actor: Actor, teamId: string, session: ClientSession, allowLead: boolean) {
    const team = await teamController.findTeam(teamId, session);
    if (!team || team.status !== "active") throw missing("Team");
    const { role } = await this.workspaceAccess(team.workspace_id, actor.member_id, session);
    const lead = allowLead && team.member_ids.some((member) => member.member_id === actor.member_id && member.role === "TEAM_LEAD");
    if (team.project_id) {
      const access = await this.projectAccess(team.project_id, actor.member_id, session);
      if (!access.project.team_ids.includes(teamId)) throw missing("Team");
      if (!access.can_manage && !lead) throw forbidden();
    } else if (!managerRoles.includes(role) && !lead) throw forbidden();
    return team;
  }

  async updateTeam(actor: Actor, teamId: string, patch: Partial<Pick<TeamRecord, "name" | "description">> | null) {
    const result = await transaction(async (session, record) => {
      await this.manageTeam(actor, teamId, session, Boolean(patch));
      const projects = await Project.find({ status: "active", team_ids: teamId }).select("project_id workspace_id").session(session).lean().exec();
      if (!patch && projects.length) throw conflict("Detach this team from its active projects before archiving it");
      const team = await teamController.updateTeam(teamId, patch ?? { status: "archived" }, session);
      for (const project of projects) {
        record(project.workspace_id, { projectId: project.project_id, type: "team.updated", resourceId: teamId, actorId: actor.member_id });
      }
      return team;
    });
    return result;
  }

  private async changeTeamMember(actor: Actor, teamId: string, memberId: string, role: TeamRole | null) {
    const result = await transaction(async (session, record) => {
      const team = await this.manageTeam(actor, teamId, session, true);
      const target = team.member_ids.find((member) => member.member_id === memberId);
      if (role && !target && (team.project_id || await Project.exists({
        app_name, workspace_id: team.workspace_id, status: "active", team_ids: teamId,
      }).session(session))) throw conflict("Invite this member to join the team");
      if (target?.role === "TEAM_LEAD" && role !== "TEAM_LEAD" &&
        !team.member_ids.some((member) => member.member_id !== memberId && member.role === "TEAM_LEAD")) {
        throw conflict("Assign another team lead before removing or changing the last lead");
      }
      if (role) {
        try {
          if (team.project_id) await this.projectAccess(team.project_id, memberId, session);
          else await this.workspaceAccess(team.workspace_id, memberId, session);
        } catch (error) {
          if (error instanceof AppError && error.statusCode === 404) throw invalid(team.project_id ? "Member must already have project access" : "Member is not an active workspace member");
          throw error;
        }
        await teamController.addTeamMember(teamId, memberId, role, session);
      } else {
        if (await Task.exists({ team_id: teamId, assignee_id: memberId, ...activeTasks }).session(session)) {
          throw conflict("Reassign or unassign this member’s active team tasks first");
        }
        await teamController.removeTeamMember(teamId, memberId, session);
      }
      const projects = await Project.find({ status: "active", team_ids: teamId }).select("project_id workspace_id").session(session).lean().exec();
      for (const project of projects) {
        record(project.workspace_id, { projectId: project.project_id, type: "team.membership.changed", resourceId: teamId, actorId: actor.member_id });
      }
      return teamController.findTeam(teamId, session);
    });
    return result;
  }

  addTeamMember(actor: Actor, teamId: string, memberId: string, role: TeamRole) {
    return this.changeTeamMember(actor, teamId, memberId, role);
  }

  removeTeamMember(actor: Actor, teamId: string, memberId: string) {
    return this.changeTeamMember(actor, teamId, memberId, null);
  }

  private teamsForProject(project: Pick<IProject, "workspace_id" | "project_id" | "team_ids">) {
    return Team.find({ workspace_id: project.workspace_id, team_id: { $in: project.team_ids }, status: "active",
      $or: [{ project_id: null }, { project_id: project.project_id }] })
      .sort({ name: 1, team_id: 1 }).select("-association_revision -_id").lean().exec();
  }

  async projectTeams(actor: Actor, projectId: string) {
    const access = await this.projectAccess(projectId, actor.member_id);
    if (access.can_manage) return this.teamsForProject(access.project);
    const teamIds = await this.taskTeamIds(access.project, actor.member_id);
    return this.teamsForProject({ ...access.project, team_ids: teamIds });
  }

  async associateTeam(actor: Actor, projectId: string, teamId: string) {
    const result = await transaction(async (session, record) => {
      const project = await this.requireProjectManager(projectId, actor.member_id, session);
      await this.lockProject(projectId, session);
      await this.claimTeam(project, teamId, session);
      await projectController.addProjectTeam(projectId, teamId, session);
      const updated = await projectController.findProject(projectId, session);
      if (!updated) throw missing("Project");
      record(project.workspace_id, { projectId, type: "project.teams.changed", resourceId: teamId, actorId: actor.member_id });
      return publicProject(updated);
    });
    return result;
  }

  async removeProjectTeam(actor: Actor, projectId: string, teamId: string) {
    const result = await transaction(async (session, record) => {
      const project = await this.requireProjectManager(projectId, actor.member_id, session);
      if (!project.team_ids.includes(teamId)) return publicProject(project);
      await this.lockProject(projectId, session);
      const otherTeamIds = project.team_ids.filter((id) => id !== teamId);
      if (!await Team.exists({ workspace_id: project.workspace_id, team_id: { $in: otherTeamIds }, status: "active" }).session(session)) {
        throw conflict("Cannot remove the last active team");
      }
      if (await Task.exists({ project_id: projectId, team_id: teamId, ...activeTasks }).session(session)) {
        throw conflict("Reassign active tasks before removing this team");
      }
      await projectController.removeProjectTeam(projectId, teamId, session);
      await Team.updateOne({ app_name, workspace_id: project.workspace_id, project_id: projectId, team_id: teamId },
        { $set: { status: "archived" } }, { session });
      record(project.workspace_id, { projectId, type: "project.teams.changed", resourceId: teamId, actorId: actor.member_id });
      return publicProject({ ...project, team_ids: otherTeamIds });
    });
    return result;
  }

  async createTask(
    actor: Actor, projectId: string, input: TaskCreation, taskId: string = randomUUID(),
    preparePrimaryTask?: (session: ClientSession) => Promise<void>,
  ) {
    assertDateOrder(input.start_date, input.due_date);
    const result = await transaction(async (session, record) => {
      const project = await this.requireProjectWrite(projectId, actor.member_id, session);
      await this.lockProject(projectId, session);
      if (preparePrimaryTask) await preparePrimaryTask(session);
      const board = await this.findBoard(project, session, { columnId: input.column_id });
      const team = await this.eligibleTeam(project, input.team_id, session);
      this.assertTeamMember(team, actor.member_id);
      if (preparePrimaryTask) {
        if (project.additional_boards?.some(({ board_id }) => board.board_id === board_id)) {
          throw invalid("Select a column on the primary board");
        }
        // Imports and recurrence workers can retry the same logical task.
        const existing = await taskController.findTask(taskId, session);
        if (existing) {
          if (existing.project_id !== projectId || existing.reporter_id !== actor.member_id) {
            throw invalid("Task identifier is already in use");
          }
          return existing;
        }
      }
      await this.assertAssignee(project, team, input.assignee_id, session);
      if (input.parent_task_id) {
        const parent = await Task.exists({
          project_id: projectId, board_id: board.board_id, task_id: input.parent_task_id, parent_task_id: null,
          team_id: { $in: await this.taskTeamIds(project, actor.member_id, session) }, ...activeTasks,
        }).session(session);
        if (!parent) throw invalid("Subtasks require an active top-level parent in the same project");
      }
      const last = await Task.findOne({ project_id: projectId, board_id: board.board_id, column_id: input.column_id, ...activeTasks })
        .sort({ position: -1 }).select("position").session(session).lean().exec();
      const task = await taskController.createTask({
        ...input,
        task_id: taskId,
        app_name,
        project_id: projectId,
        board_id: board.board_id,
        priority: input.priority ?? "medium",
        reporter_id: actor.member_id,
        position: (last?.position ?? -1) + 1,
      }, session);
      record(project.workspace_id, { projectId, type: "task.created", resourceId: task.task_id, actorId: actor.member_id, version: task.version }, taskNotices(task, actor.member_id, "assigned"));
      return task;
    });
    return result;
  }

  async listTasks(actor: Actor, projectId: string) {
    const { project } = await this.projectAccess(projectId, actor.member_id);
    return taskController.listTasks(projectId, undefined, await this.taskTeamIds(project, actor.member_id));
  }

  async taskInTransaction(actor: Actor, taskId: string, session: ClientSession, deleting = false) {
    const task = await taskController.findTask(taskId, session);
    if (!task || task.status !== "active" || task.deleted_at) throw missing("Task");
    const access = await this.projectAccess(task.project_id, actor.member_id, session);
    if (deleting ? !access.can_delete_tasks : !access.can_write) throw forbidden();
    const { project } = access;
    await this.lockProject(project.project_id, session);
    this.assertTeamMember(await this.eligibleTeam(project, task.team_id, session), actor.member_id);
    return { task, project };
  }

  async updateTask(actor: Actor, taskId: string, patch: TaskPatch) {
    const result = await transaction(async (session, record) => {
      const { project, task } = await this.taskInTransaction(actor, taskId, session);
      const { expected_version, assignee_id, start_date, due_date, ...details } = patch;
      if (task.version !== expected_version) throw conflict("Stale task version");
      assertDateOrder(start_date === undefined ? task.start_date : start_date, due_date === undefined ? task.due_date : due_date);
      const team = await this.eligibleTeam(project, details.team_id ?? task.team_id, session);
      this.assertTeamMember(team, actor.member_id);
      if (details.team_id !== undefined || assignee_id !== undefined) {
        await this.assertAssignee(project, team, assignee_id === undefined ? task.assignee_id : assignee_id ?? undefined, session);
      }
      const updated = await taskController.updateTask(taskId, expected_version, {
        ...details,
        ...(assignee_id ? { assignee_id } : {}),
        ...(start_date ? { start_date } : {}),
        ...(due_date ? { due_date } : {}),
      }, {
        ...(assignee_id === null ? { assignee_id: "" } : {}),
        ...(start_date === null ? { start_date: "" } : {}),
        ...(due_date === null ? { due_date: "" } : {}),
      }, session);
      if (!updated) throw conflict("Stale task version");
      const noticeType = updated.assignee_id !== task.assignee_id ? "assigned" : "updated";
      record(project.workspace_id, { projectId: project.project_id, type: "task.updated", resourceId: taskId, actorId: actor.member_id, version: updated.version }, taskNotices(updated, actor.member_id, noticeType));
      return updated;
    });
    return result;
  }

  async moveTask(actor: Actor, taskId: string, input: { expected_version: number; column_id: string; position: number }) {
    const result = await transaction(async (session, record) => {
      const { project, task } = await this.taskInTransaction(actor, taskId, session);
      if (task.version !== input.expected_version) throw conflict("Stale task version");
      const board = await this.findBoard(project, session, project.primary_columns?.length ? { boardId: task.board_id } : {});
      this.column(board.columns, input.column_id);
      const tasks = await Task.find({ project_id: task.project_id, board_id: board.board_id, column_id: input.column_id, task_id: { $ne: taskId }, ...activeTasks })
        .sort({ position: 1, task_id: 1 }).select("task_id position team_id").session(session).lean().exec();
      const teamIds = await this.taskTeamIds(project, actor.member_id, session);
      const visible = tasks.map((item, index) => teamIds.includes(item.team_id) ? index : -1).filter((index) => index >= 0);
      if (input.position > visible.length) throw conflict("Column has changed. Reload the board and try again");
      const insertion = visible[input.position] ?? ((visible.at(-1) ?? tasks.length - 1) + 1);
      // shortcut: positions are compacted on each move, switch to sparse ranks for unusually large columns.
      const positionUpdates = tasks.flatMap((item, index) => {
        const position = index < insertion ? index : index + 1;
        return item.position === position ? [] : [{
          updateOne: { filter: { task_id: item.task_id }, update: { $set: { position } }, timestamps: false },
        }];
      });
      if (positionUpdates.length) await Task.bulkWrite(positionUpdates, { session });
      const updated = await taskController.updateTask(taskId, input.expected_version, {
        column_id: input.column_id, position: insertion, board_id: board.board_id,
      }, {}, session);
      if (!updated) throw conflict("Stale task version");
      record(project.workspace_id, { projectId: project.project_id, type: "task.moved", resourceId: taskId, actorId: actor.member_id, version: updated.version }, taskNotices(updated, actor.member_id, "moved"));
      return updated;
    });
    return result;
  }

  async deleteTask(actor: Actor, taskId: string) {
    await transaction(async (session, record) => {
      const { project } = await this.taskInTransaction(actor, taskId, session, true);
      if (await Task.exists({ project_id: project.project_id, parent_task_id: taskId, ...activeTasks }).session(session)) {
        throw conflict("Remove active subtasks before deleting this task");
      }
      const deleted = await taskController.deleteTask(taskId, session);
      if (!deleted) throw missing("Task");
      record(project.workspace_id, { projectId: project.project_id, type: "task.deleted", resourceId: taskId, actorId: actor.member_id, version: deleted.version });
    });
  }
}

export default new DomainController();
