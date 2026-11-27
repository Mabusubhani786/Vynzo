import { randomUUID } from "node:crypto";
import RestController from "@/helper/rest.controller.ts";
import { Project } from "@/schemas/collections/project.schema.ts";
import type { IProject, ProjectRecord } from "@/schemas/types/project.types.ts";
import type { TaskRecord } from "@/schemas/types/task.types.ts";
import type { TeamRecord } from "@/schemas/types/team.types.ts";
import type { Actor } from "@/schemas/types/user.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import projectController from "./project.controller.ts";
import taskController from "./task.controller.ts";
import teamController from "./team.controller.ts";
import workspaceController from "./workspace.controller.ts";
import workspaceMembershipController from "./workspace_membership.controller.ts";

class DomainController extends RestController<IProject, Partial<IProject>> {
  protected override readonly model = Project;

  constructor() {
    super({
      tableName: "project",
      schema: "project",
      lookupID: "project_id",
    });
  }

  private async requireWorkspaceMember(workspaceId: string, userId: string) {
    const workspace = await workspaceController.findWorkspaceById(workspaceId, "vynzo");
    if (!workspace) throw new AppError(404, "not_found", "Workspace not found");
    const isMember =
      workspace.owner_user_id === userId ||
      (await workspaceMembershipController.hasActiveMembership(workspaceId, userId));
    if (!isMember) throw new AppError(404, "not_found", "Workspace not found");
    return workspace;
  }

  private async requireProjectAccess(
    projectId: string,
    userId: string,
  ): Promise<ProjectRecord> {
    const project = await projectController.findProject(projectId);
    if (!project || project.status === "archived") {
      throw new AppError(404, "not_found", "Project not found");
    }
    await this.requireWorkspaceMember(project.workspace_id, userId);
    return project;
  }

  private async requireProjectManager(projectId: string, userId: string) {
    const project = await this.requireProjectAccess(projectId, userId);
    const members = await workspaceMembershipController.listMembers(project.workspace_id);
    const member = members.find((m) => m.user_id === userId);
    const role = project.owner_user_id === userId ? "OWNER" : member?.role_code;
    if (!role || !["OWNER", "ADMIN", "PROJECT_MANAGER"].includes(role)) {
      throw new AppError(403, "forbidden", "Insufficient permissions");
    }
    return project;
  }

  private async assertTeamEligible(project: ProjectRecord, teamId: string) {
    const team = await teamController.findTeam(teamId);
    if (!team || team.status !== "active" || team.workspace_id !== project.workspace_id || !project.team_ids.includes(teamId)) {
      throw new AppError(422, "validation_error", "Team is not eligible for this project");
    }
    return team;
  }

  findTask(taskId: string) {
    return taskController.findTask(taskId);
  }

  async createProject(
    actor: Actor,
    input: {
      workspace_id: string;
      name: string;
      initial_team_name: string;
      description?: string;
    },
  ) {
    await this.requireWorkspaceMember(input.workspace_id, actor.user_id);
    const projectId = randomUUID();
    const teamId = randomUUID();
    const boardId = randomUUID();

    const team = await teamController.createTeam({
      team_id: teamId,
      app_name: "vynzo",
      workspace_id: input.workspace_id,
      name: input.initial_team_name,
    });
    await teamController.addTeamMember(teamId, actor.user_id, "TEAM_LEAD");

    const project = await projectController.createProject({
      project_id: projectId,
      app_name: "vynzo",
      workspace_id: input.workspace_id,
      name: input.name,
      ...(input.description ? { description: input.description } : {}),
      visibility: "workspace",
      owner_user_id: actor.user_id,
    });
    await projectController.addProjectTeam(projectId, teamId);

    return { ...project, team_ids: [teamId], primary_board_id: boardId };
  }

  listProjects(actor: Actor, workspaceId: string) {
    return this.requireWorkspaceMember(workspaceId, actor.user_id).then(() =>
      projectController.listProjects(workspaceId),
    );
  }

  getProject(actor: Actor, projectId: string) {
    return this.requireProjectAccess(projectId, actor.user_id);
  }

  async updateProject(
    actor: Actor,
    projectId: string,
    patch: { name?: string; description?: string },
  ) {
    await this.requireProjectManager(projectId, actor.user_id);
    const updated = await projectController.updateProject(projectId, patch);
    if (!updated) throw new AppError(404, "not_found", "Project not found");
    return updated;
  }

  async archiveProject(actor: Actor, projectId: string) {
    await this.requireProjectManager(projectId, actor.user_id);
    const updated = await projectController.updateProject(projectId, { status: "archived" });
    if (!updated) throw new AppError(404, "not_found", "Project not found");
    return updated;
  }

  async createTeam(actor: Actor, workspaceId: string, name: string) {
    await this.requireWorkspaceMember(workspaceId, actor.user_id);
    const team = await teamController.createTeam({
      team_id: randomUUID(),
      app_name: "vynzo",
      workspace_id: workspaceId,
      name,
    });
    await teamController.addTeamMember(team.team_id, actor.user_id, "TEAM_LEAD");
    return team;
  }

  async listTeams(actor: Actor, workspaceId: string) {
    await this.requireWorkspaceMember(workspaceId, actor.user_id);
    return teamController.listTeams(workspaceId);
  }

  async addTeamMember(
    actor: Actor,
    teamId: string,
    userId: string,
    role: "TEAM_LEAD" | "TEAM_MEMBER",
  ) {
    const team = await teamController.findTeam(teamId);
    if (!team) throw new AppError(404, "not_found", "Team not found");
    await this.requireWorkspaceMember(team.workspace_id, actor.user_id);
    const eligible = await workspaceMembershipController.hasActiveMembership(team.workspace_id, userId);
    if (!eligible) throw new AppError(422, "validation_error", "User is not an active workspace member");
    await teamController.addTeamMember(teamId, userId, role);
    return teamController.findTeam(teamId);
  }

  async projectTeams(actor: Actor, projectId: string) {
    const project = await this.requireProjectAccess(projectId, actor.user_id);
    const teams: TeamRecord[] = [];
    for (const teamId of project.team_ids) {
      const team = await teamController.findTeam(teamId);
      if (team && team.status === "active") teams.push(team);
    }
    return teams;
  }

  async associateTeam(actor: Actor, projectId: string, teamId: string) {
    const project = await this.requireProjectManager(projectId, actor.user_id);
    const team = await teamController.findTeam(teamId);
    if (!team || team.status !== "active" || team.workspace_id !== project.workspace_id) {
      throw new AppError(422, "validation_error", "Team is not eligible for this project");
    }
    await projectController.addProjectTeam(projectId, teamId);
    return projectController.findProject(projectId);
  }

  async removeProjectTeam(actor: Actor, projectId: string, teamId: string) {
    const project = await this.requireProjectManager(projectId, actor.user_id);
    if (project.team_ids.length <= 1 && project.team_ids.includes(teamId)) {
      throw new AppError(409, "conflict", "Cannot remove the last active team");
    }
    await projectController.removeProjectTeam(projectId, teamId);
    return projectController.findProject(projectId);
  }

  async createTask(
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
  ) {
    const project = await this.requireProjectAccess(projectId, actor.user_id);
    await this.assertTeamEligible(project, input.team_id);
    if (input.assignee_id) {
      const members = await teamController.listTeamMembers(input.team_id);
      if (!members.some((m) => m.user_id === input.assignee_id)) {
        throw new AppError(422, "validation_error", "Assignee is not a member of the team");
      }
    }
    const tasks = await taskController.listTasks(projectId);
    return taskController.createTask({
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
  }

  listTasks(actor: Actor, projectId: string) {
    return this.requireProjectAccess(projectId, actor.user_id).then(() =>
      taskController.listTasks(projectId),
    );
  }

  async updateTask(
    actor: Actor,
    taskId: string,
    patch: { title?: string; description?: string; team_id?: string; assignee_id?: string; column_id?: string; position?: number; expected_version: number },
  ) {
    const task = await taskController.findTask(taskId);
    if (!task || task.deleted_at) throw new AppError(404, "not_found", "Task not found");
    const project = await this.requireProjectAccess(task.project_id, actor.user_id);
    if (task.version !== patch.expected_version) throw new AppError(409, "conflict", "Stale task version");
    if (patch.team_id) await this.assertTeamEligible(project, patch.team_id);
    if (patch.assignee_id) {
      const members = await teamController.listTeamMembers(patch.team_id ?? task.team_id);
      if (!members.some((m) => m.user_id === patch.assignee_id)) {
        throw new AppError(422, "validation_error", "Assignee is not a member of the team");
      }
    }
    const updated = await taskController.updateTask(taskId, {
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
  }

  async deleteTask(actor: Actor, taskId: string) {
    const task = await taskController.findTask(taskId);
    if (!task || task.deleted_at) throw new AppError(404, "not_found", "Task not found");
    await this.requireProjectAccess(task.project_id, actor.user_id);
    await taskController.deleteTask(taskId);
  }
}

export default new DomainController();
