export interface IInvitation {
  app_name: string;
  project_id?: string;
  team_id?: string;
  invited_member_id?: string;
  invitation_id: string;
  workspace_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role_code: string;
  token_hash: string;
  temp_password_hash: string;
  invited_by_name: string;
  expires_at: Date;
  revoked_at?: Date | null;
  accepted_at?: Date | null;
  invited_by: string;
  created_date?: Date;
  updated_date?: Date;
}

export interface InvitationRecord {
  invitation_id: string;
  workspace_id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  role_code: string;
  token_hash: string;
  temp_password_hash?: string;
  invited_by_name?: string;
  expires_at: Date;
  revoked_at: Date | null;
  accepted_at: Date | null;
  invited_by: string;
  created_date?: Date;
}
