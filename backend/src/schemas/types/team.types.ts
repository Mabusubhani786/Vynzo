export interface ITeam {
  team_id: string;
  app_name: string;
  workspace_id: string;
  name: string;
  description?: string;
  status: "active" | "archived";
  member_ids: Array<{ user_id: string; role: "TEAM_LEAD" | "TEAM_MEMBER" }>;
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
