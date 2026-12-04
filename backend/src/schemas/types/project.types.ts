import type { TaskRecord } from "./task.types.ts";
import type { TeamRecord } from "./team.types.ts";

export interface ProjectColumn {
  column_id: string;
  name: string;
  position: number;
  is_done: boolean;
}

export interface ProjectBoard {
  board_id: string;
  name: string;
  columns: ProjectColumn[];
  archived?: boolean;
}

export const projectPermissions = ["write_tasks", "delete_tasks", "manage_columns"] as const;

export interface ProjectRole {
  role_id: string;
  name: string;
  permissions: Array<(typeof projectPermissions)[number]>;
}

export interface IProject {
  project_id: string;
  app_name: string;
  workspace_id: string;
  name: string;
  description?: string;
  status: "active" | "archived";
  visibility: "private" | "workspace";
  start_date?: Date;
  target_date?: Date;
  owner_member_id: string;
  team_ids: string[];
  primary_board_id?: string;
  primary_columns?: ProjectColumn[];
  additional_boards?: ProjectBoard[];
  custom_roles?: ProjectRole[];
  board_revision?: number;
}

export interface ProjectRecord {
  project_id: string;
  app_name: string;
  workspace_id: string;
  name: string;
  description?: string;
  status: "active" | "archived";
  visibility: "private" | "workspace";
  start_date?: Date;
  target_date?: Date;
  owner_member_id: string;
  team_ids: string[];
  primary_board_id?: string;
}

export interface DomainRepository {
  createProject(input: Omit<ProjectRecord, "status" | "team_ids">): Promise<ProjectRecord>;
  findProject(project_id: string): Promise<ProjectRecord | null>;
  listProjects(workspace_id: string): Promise<ProjectRecord[]>;
  updateProject(project_id: string, patch: Partial<Pick<ProjectRecord, "name" | "description" | "status" | "visibility" | "target_date" | "primary_board_id">>): Promise<ProjectRecord | null>;
  createTeam(input: Omit<TeamRecord, "status" | "member_ids">): Promise<TeamRecord>;
  findTeam(team_id: string): Promise<TeamRecord | null>;
  listTeams(workspace_id: string): Promise<TeamRecord[]>;
  updateTeam(team_id: string, patch: Partial<Pick<TeamRecord, "name" | "description" | "status">>): Promise<TeamRecord | null>;
  addTeamMember(team_id: string, member_id: string, role: "TEAM_LEAD" | "TEAM_MEMBER"): Promise<void>;
  removeTeamMember(team_id: string, member_id: string): Promise<void>;
  listTeamMembers(team_id: string): Promise<TeamRecord["member_ids"]>;
  addProjectTeam(project_id: string, team_id: string): Promise<void>;
  removeProjectTeam(project_id: string, team_id: string): Promise<void>;
  createTask(input: Omit<TaskRecord, "version" | "status" | "position" | "labels"> & Partial<Pick<TaskRecord, "position" | "labels">>): Promise<TaskRecord>;
  findTask(task_id: string): Promise<TaskRecord | null>;
  listTasks(project_id: string): Promise<TaskRecord[]>;
  updateTask(task_id: string, patch: Partial<Omit<TaskRecord, "task_id" | "app_name">>): Promise<TaskRecord | null>;
  deleteTask(task_id: string): Promise<void>;
}
