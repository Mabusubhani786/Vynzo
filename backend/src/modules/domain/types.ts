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
  owner_user_id: string;
  team_ids: string[];
  primary_board_id?: string;
}
export interface TeamRecord {
  team_id: string;
  app_name: string;
  workspace_id: string;
  name: string;
  description?: string;
  status: "active" | "archived";
  member_ids: Array<{ user_id: string; role: "TEAM_LEAD" | "TEAM_MEMBER" }>;
}
export interface TaskRecord {
  task_id: string;
  app_name: string;
  project_id: string;
  board_id: string;
  column_id: string;
  team_id: string;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high" | "critical";
  assignee_id?: string;
  reporter_id: string;
  due_date?: Date;
  labels: string[];
  position: number;
  version: number;
  status: "active" | "archived";
  deleted_at?: Date;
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
  addTeamMember(team_id: string, user_id: string, role: "TEAM_LEAD" | "TEAM_MEMBER"): Promise<void>;
  removeTeamMember(team_id: string, user_id: string): Promise<void>;
  listTeamMembers(team_id: string): Promise<TeamRecord["member_ids"]>;
  addProjectTeam(project_id: string, team_id: string): Promise<void>;
  removeProjectTeam(project_id: string, team_id: string): Promise<void>;
  createTask(input: Omit<TaskRecord, "version" | "status" | "position" | "labels"> & Partial<Pick<TaskRecord, "position" | "labels">>): Promise<TaskRecord>;
  findTask(task_id: string): Promise<TaskRecord | null>;
  listTasks(project_id: string): Promise<TaskRecord[]>;
  updateTask(task_id: string, patch: Partial<Omit<TaskRecord, "task_id" | "app_name">>): Promise<TaskRecord | null>;
  deleteTask(task_id: string): Promise<void>;
}
