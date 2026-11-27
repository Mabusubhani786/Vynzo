export interface WorkspaceRecord {
  workspace_id: string;
  app_name: string;
  name: string;
  description?: string;
  owner_user_id: string;
  status: "active" | "archived";
  workspace_members_ids: Array<{
    user_id: string;
    role_code: string;
    status: "active" | "removed";
    joined_date: string;
  }>;
  project_ids: string[];
}

export interface MembershipRecord {
  workspace_id: string;
  user_id: string;
  role_code: string;
  status: "active" | "removed";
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

export interface WorkspaceRepository {
  createWorkspace(input: {
    workspace_id: string;
    app_name: string;
    name: string;
    owner_user_id: string;
  }): Promise<WorkspaceRecord>;
  findWorkspaceById(workspace_id: string, app_name: string): Promise<WorkspaceRecord | null>;
  listWorkspacesForUser(app_name: string, user_id: string): Promise<WorkspaceRecord[]>;
  updateWorkspace(
    workspace_id: string,
    patch: { name?: string; description?: string },
  ): Promise<WorkspaceRecord | null>;
  listMembers(workspace_id: string): Promise<MembershipRecord[]>;
  addMembership(input: {
    workspace_id: string;
    user_id: string;
    role_code: string;
  }): Promise<void>;
  hasActiveMembership(workspace_id: string, user_id: string): Promise<boolean>;
  createInvitation(input: {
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
    invited_by: string;
  }): Promise<InvitationRecord>;
  listInvitations(workspace_id: string): Promise<InvitationRecord[]>;
  resendInvitation(input: {
    invitation_id: string;
    token_hash: string;
    temp_password_hash: string;
    expires_at: Date;
  }): Promise<InvitationRecord | null>;
  findActiveInvitationByEmail(
    workspace_id: string,
    email: string,
  ): Promise<InvitationRecord | null>;
  findInvitationByTokenHash(token_hash: string): Promise<InvitationRecord | null>;
  findInvitationById(invitation_id: string): Promise<InvitationRecord | null>;
  revokeInvitation(invitation_id: string): Promise<void>;
  markInvitationAccepted(invitation_id: string): Promise<void>;
  acceptInvitationAtomic(input: {
    invitation_id: string;
    workspace_id: string;
    user_id: string;
    role_code: string;
  }): Promise<boolean>;
  activateInvitationAtomic(input: {
    invitation_id: string;
    workspace_id: string;
    user_id: string;
    user_id_value: string;
    email: string;
    first_name: string;
    last_name: string;
    role_code: string;
    role_id: string;
    role_name: string;
    passwordHash: string;
  }): Promise<boolean>;
}
