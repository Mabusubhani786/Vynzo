export interface IWorkspaceMembership {
  app_name: string;
  workspace_id: string;
  member_id: string;
  role_code: string;
  status: "active" | "removed";
  created_date?: Date;
  updated_date?: Date;
}

export interface MembershipRecord {
  workspace_id: string;
  member_id: string;
  role_code: string;
  status: "active" | "removed";
}
