export interface IWorkspaceMember {
  workspace_id: string;
  workspace_name: string;
  member_id: string;
  member_name: string;
  role_code: string;
}

export interface MemberAccessRepository {
  listWorkspaces(memberId: string): Promise<Array<Record<string, unknown>>>;
  listProjects(memberId: string, workspaceId: string): Promise<Array<Record<string, unknown>>>;
  listTasks(memberId: string, projectId: string): Promise<Array<Record<string, unknown>>>;
}
