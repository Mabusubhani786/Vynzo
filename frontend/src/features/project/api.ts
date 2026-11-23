import { request } from "@/lib/api.ts";

export interface Project {
  project_id: string;
  workspace_id: string;
  name: string;
  description?: string;
  status: string;
  team_ids: string[];
  primary_board_id?: string;
}
export interface Column {
  column_id: string;
  board_id: string;
  project_id: string;
  name: string;
  position: number;
}
export interface Team {
  team_id: string;
  workspace_id: string;
  name: string;
  status: string;
}
export interface Task {
  task_id: string;
  project_id: string;
  column_id: string;
  team_id: string;
  title: string;
  priority: string;
  assignee_id?: string;
  reporter_id: string;
  position: number;
  version: number;
}

export const listProjects = (workspaceId: string) =>
  request<Project[]>(`/api/v1/workspaces/${workspaceId}/projects`);

export const createProject = (workspaceId: string, name: string, initialTeamName: string) =>
  request<Project>(`/api/v1/workspaces/${workspaceId}/projects`, {
    method: "POST",
    body: JSON.stringify({ name, initial_team_name: initialTeamName }),
  });

export const getProject = (projectId: string) =>
  request<Project>(`/api/v1/projects/${projectId}`);

export const getBoard = (projectId: string) =>
  request<{ board: { board_id: string; name: string }; columns: Column[] }>(
    `/api/v1/projects/${projectId}/board`,
  );

export const listProjectTeams = (projectId: string) =>
  request<Team[]>(`/api/v1/projects/${projectId}/teams`);

export const listTasks = (projectId: string) =>
  request<Task[]>(`/api/v1/projects/${projectId}/tasks`);

export const createTask = (
  projectId: string,
  input: { column_id: string; team_id: string; title: string; priority?: string },
) =>
  request<Task>(`/api/v1/projects/${projectId}/tasks`, {
    method: "POST",
    body: JSON.stringify(input),
  });

export const associateTeam = (projectId: string, teamId: string) =>
  request<Project>(`/api/v1/projects/${projectId}/teams`, {
    method: "POST",
    body: JSON.stringify({ team_id: teamId }),
  });
