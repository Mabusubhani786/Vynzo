import { randomUUID } from "node:crypto";
import { AppError } from "../../shared/errors/index.ts";
import type { WorkspaceRepository } from "../workspace/types.ts";
import { DEFAULT_COLUMNS } from "./models.ts";
import type { DomainRepository, ProjectRecord, TaskRecord, TeamRecord } from "./types.ts";

export interface Actor {
  user_id: string;
  email: string;
}

const requireWorkspaceMember = async (
  workspaceRepo: WorkspaceRepository,
  workspaceId: string,
  userId: string,
) => {
  const workspace = await workspaceRepo.findWorkspaceById(workspaceId, "vynzo");
  if (!workspace) throw new AppError(404, "not_found", "Workspace not found");
  const isMember =
    workspace.owner_user_id === userId ||
    workspace.workspace_members_ids.some((m) => m.user_id === userId && m.status === "active");
  if (!isMember) throw new AppError(404, "not_found", "Workspace not found");
  return workspace;
};

const requireProjectAccess = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  projectId: string,
  userId: string,
): Promise<ProjectRecord> => {
  const project = await domainRepo.findProject(projectId);
  if (!project || project.status === "archived") {
    throw new AppError(404, "not_found", "Project not found");
  }
  await requireWorkspaceMember(workspaceRepo, project.workspace_id, userId);
  return project;
};

const requireProjectManager = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  projectId: string,
  userId: string,
) => {
  const project = await requireProjectAccess(domainRepo, workspaceRepo, projectId, userId);
  const workspace = await workspaceRepo.findWorkspaceById(project.workspace_id, "vynzo");
  const member = workspace?.workspace_members_ids.find((m) => m.user_id === userId);
  const role = project.owner_user_id === userId ? "OWNER" : member?.role_code;
  if (!role || !["OWNER", "ADMIN", "PROJECT_MANAGER"].includes(role)) {
    throw new AppError(403, "forbidden", "Insufficient permissions");
  }
  return project;
};

export const createProject = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  input: {
    workspace_id: string;
    name: string;
    initial_team_name: string;
    description?: string;
  },
) => {
  await requireWorkspaceMember(workspaceRepo, input.workspace_id, actor.user_id);
  const projectId = randomUUID();
  const teamId = randomUUID();
  const boardId = randomUUID();

  const team = await domainRepo.createTeam({
    team_id: teamId,
    app_name: "vynzo",
    workspace_id: input.workspace_id,
    name: input.initial_team_name,
  });
  await domainRepo.addTeamMember(teamId, actor.user_id, "TEAM_LEAD");

  const project = await domainRepo.createProject({
    project_id: projectId,
    app_name: "vynzo",
    workspace_id: input.workspace_id,
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    visibility: "workspace",
    owner_user_id: actor.user_id,
  });
  await domainRepo.addProjectTeam(projectId, teamId);

  const board = await domainRepo.createBoard({
    board_id: boardId,
    app_name: "vynzo",
    project_id: projectId,
    name: "Board",
  });
  await domainRepo.updateProject(projectId, { primary_board_id: boardId });
  for (const [index, name] of DEFAULT_COLUMNS.entries()) {
    await domainRepo.createColumn({
      column_id: randomUUID(),
      app_name: "vynzo",
      board_id: boardId,
      project_id: projectId,
      name,
      position: index * 1000,
    });
  }
  return { ...project, team_ids: [teamId], primary_board_id: boardId };
};

export const listProjects = (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
) => requireWorkspaceMember(workspaceRepo, workspaceId, actor.user_id).then(() => domainRepo.listProjects(workspaceId));

export const getProject = (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
) => requireProjectAccess(domainRepo, workspaceRepo, projectId, actor.user_id);

export const updateProject = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
  patch: { name?: string; description?: string },
) => {
  await requireProjectManager(domainRepo, workspaceRepo, projectId, actor.user_id);
  const updated = await domainRepo.updateProject(projectId, patch);
  if (!updated) throw new AppError(404, "not_found", "Project not found");
  return updated;
};

export const archiveProject = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
) => {
  await requireProjectManager(domainRepo, workspaceRepo, projectId, actor.user_id);
  const updated = await domainRepo.updateProject(projectId, { status: "archived" });
  if (!updated) throw new AppError(404, "not_found", "Project not found");
  return updated;
};

export const createTeam = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
  name: string,
) => {
  await requireWorkspaceMember(workspaceRepo, workspaceId, actor.user_id);
  const team = await domainRepo.createTeam({
    team_id: randomUUID(),
    app_name: "vynzo",
    workspace_id: workspaceId,
    name,
  });
  await domainRepo.addTeamMember(team.team_id, actor.user_id, "TEAM_LEAD");
  return team;
};

export const listTeams = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
) => {
  await requireWorkspaceMember(workspaceRepo, workspaceId, actor.user_id);
  return domainRepo.listTeams(workspaceId);
};

export const addTeamMember = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  teamId: string,
  userId: string,
  role: "TEAM_LEAD" | "TEAM_MEMBER",
) => {
  const team = await domainRepo.findTeam(teamId);
  if (!team) throw new AppError(404, "not_found", "Team not found");
  await requireWorkspaceMember(workspaceRepo, team.workspace_id, actor.user_id);
  const workspace = await workspaceRepo.findWorkspaceById(team.workspace_id, "vynzo");
  const eligible = workspace?.workspace_members_ids.some((m) => m.user_id === userId && m.status === "active");
  if (!eligible) throw new AppError(422, "validation_error", "User is not an active workspace member");
  await domainRepo.addTeamMember(teamId, userId, role);
  return domainRepo.findTeam(teamId);
};

export const projectTeams = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
) => {
  const project = await requireProjectAccess(domainRepo, workspaceRepo, projectId, actor.user_id);
  const teams: TeamRecord[] = [];
  for (const teamId of project.team_ids) {
    const team = await domainRepo.findTeam(teamId);
    if (team && team.status === "active") teams.push(team);
  }
  return teams;
};

export const associateTeam = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
  teamId: string,
) => {
  const project = await requireProjectManager(domainRepo, workspaceRepo, projectId, actor.user_id);
  const team = await domainRepo.findTeam(teamId);
  if (!team || team.status !== "active" || team.workspace_id !== project.workspace_id) {
    throw new AppError(422, "validation_error", "Team is not eligible for this project");
  }
  await domainRepo.addProjectTeam(projectId, teamId);
  return domainRepo.findProject(projectId);
};

export const removeProjectTeam = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
  teamId: string,
) => {
  const project = await requireProjectManager(domainRepo, workspaceRepo, projectId, actor.user_id);
  if (project.team_ids.length <= 1 && project.team_ids.includes(teamId)) {
    throw new AppError(409, "conflict", "Cannot remove the last active team");
  }
  await domainRepo.removeProjectTeam(projectId, teamId);
  return domainRepo.findProject(projectId);
};

export const getBoard = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
) => {
  const project = await requireProjectAccess(domainRepo, workspaceRepo, projectId, actor.user_id);
  if (!project.primary_board_id) throw new AppError(404, "not_found", "Board not found");
  const board = await domainRepo.findBoard(project.primary_board_id);
  if (!board) throw new AppError(404, "not_found", "Board not found");
  return { board, columns: await domainRepo.listColumns(board.board_id) };
};

export const createColumn = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
  name: string,
) => {
  const project = await requireProjectManager(domainRepo, workspaceRepo, projectId, actor.user_id);
  if (!project.primary_board_id) throw new AppError(404, "not_found", "Board not found");
  const columns = await domainRepo.listColumns(project.primary_board_id);
  return domainRepo.createColumn({
    column_id: randomUUID(),
    app_name: "vynzo",
    board_id: project.primary_board_id,
    project_id: projectId,
    name,
    position: (columns.at(-1)?.position ?? -1000) + 1000,
  });
};

export const deleteColumn = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  columnId: string,
) => {
  const column = await domainRepo.findColumn(columnId);
  if (!column) throw new AppError(404, "not_found", "Column not found");
  await requireProjectManager(domainRepo, workspaceRepo, column.project_id, actor.user_id);
  if ((await domainRepo.countTasksInColumn(columnId)) > 0) {
    throw new AppError(409, "conflict", "Move tasks out of this column before deleting it");
  }
  await domainRepo.deleteColumn(columnId);
};

const assertTeamEligible = async (
  domainRepo: DomainRepository,
  project: ProjectRecord,
  teamId: string,
) => {
  const team = await domainRepo.findTeam(teamId);
  if (!team || team.status !== "active" || team.workspace_id !== project.workspace_id || !project.team_ids.includes(teamId)) {
    throw new AppError(422, "validation_error", "Team is not eligible for this project");
  }
  return team;
};

export const createTask = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
  input: {
    column_id: string;
    team_id: string;
    title: string;
    description?: string;
    priority?: TaskRecord["priority"];
    assignee_id?: string;
    due_date?: Date;
  },
) => {
  const project = await requireProjectAccess(domainRepo, workspaceRepo, projectId, actor.user_id);
  await assertTeamEligible(domainRepo, project, input.team_id);
  if (input.assignee_id) {
    const members = await domainRepo.listTeamMembers(input.team_id);
    if (!members.some((m) => m.user_id === input.assignee_id)) {
      throw new AppError(422, "validation_error", "Assignee is not a member of the team");
    }
  }
  const column = (await domainRepo.listColumns(project.primary_board_id ?? "")).find(
    (c) => c.column_id === input.column_id,
  );
  if (!column) throw new AppError(422, "validation_error", "Column is not part of this board");
  const tasks = await domainRepo.listTasks(projectId);
  return domainRepo.createTask({
    task_id: randomUUID(),
    app_name: "vynzo",
    project_id: projectId,
    board_id: project.primary_board_id!,
    column_id: input.column_id,
    team_id: input.team_id,
    title: input.title,
    ...(input.description ? { description: input.description } : {}),
    priority: input.priority ?? "medium",
    reporter_id: actor.user_id,
    ...(input.assignee_id ? { assignee_id: input.assignee_id } : {}),
    ...(input.due_date ? { due_date: input.due_date } : {}),
    position: tasks.length * 1000,
  });
};

export const listTasks = (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  projectId: string,
) => requireProjectAccess(domainRepo, workspaceRepo, projectId, actor.user_id).then(() => domainRepo.listTasks(projectId));

export const updateTask = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  taskId: string,
  patch: { title?: string; description?: string; team_id?: string; assignee_id?: string; column_id?: string; position?: number; expected_version: number },
) => {
  const task = await domainRepo.findTask(taskId);
  if (!task || task.deleted_at) throw new AppError(404, "not_found", "Task not found");
  const project = await requireProjectAccess(domainRepo, workspaceRepo, task.project_id, actor.user_id);
  if (task.version !== patch.expected_version) throw new AppError(409, "conflict", "Stale task version");
  if (patch.team_id) await assertTeamEligible(domainRepo, project, patch.team_id);
  if (patch.assignee_id) {
    const members = await domainRepo.listTeamMembers(patch.team_id ?? task.team_id);
    if (!members.some((m) => m.user_id === patch.assignee_id)) {
      throw new AppError(422, "validation_error", "Assignee is not a member of the team");
    }
  }
  const updated = await domainRepo.updateTask(taskId, {
    ...(patch.title ? { title: patch.title } : {}),
    ...(patch.description ? { description: patch.description } : {}),
    ...(patch.team_id ? { team_id: patch.team_id } : {}),
    ...(patch.assignee_id ? { assignee_id: patch.assignee_id } : {}),
    ...(patch.column_id ? { column_id: patch.column_id } : {}),
    ...(patch.position !== undefined ? { position: patch.position } : {}),
    version: task.version + 1,
  });
  if (!updated) throw new AppError(404, "not_found", "Task not found");
  return updated;
};

export const deleteTask = async (
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  actor: Actor,
  taskId: string,
) => {
  const task = await domainRepo.findTask(taskId);
  if (!task || task.deleted_at) throw new AppError(404, "not_found", "Task not found");
  await requireProjectAccess(domainRepo, workspaceRepo, task.project_id, actor.user_id);
  await domainRepo.deleteTask(taskId);
};
