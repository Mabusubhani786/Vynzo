export interface IProjectMembership {
  app_name: string;
  workspace_id: string;
  workspace_name: string;
  project_id: string;
  project_name: string;
  member_id: string;
  member_name: string;
  role_code: string;
  status: "active" | "removed";
  explicit_access?: boolean;
}
