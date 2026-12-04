import { request } from "@/lib/api.ts";

export interface Workspace {
  workspace_id: string;
  app_name: string;
  name: string;
  description?: string;
  owner_member_id: string;
  status: "active" | "archived";
}

export interface Member {
  workspace_id: string;
  member_id: string;
  role_code: string;
  status: "active" | "removed";
  name: string;
}

export interface InvitationRole {
  code: "ADMIN" | "EMPLOYEE";
  name: string;
}

export interface InvitationResult {
  invitation: {
    invitation_id: string;
    workspace_id: string;
    email: string;
    role_code: string;
    expires_at: string;
  };
  link: string;
  token?: string;
  temporary_password?: string;
}

export interface InvitationView {
  invitation_id: string;
  workspace_id: string;
  email: string;
  role_code: string;
  expires_at: string;
  first_name: string;
  last_name: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  invited_by_name: string;
  created_date?: string;
}

export interface Team {
  workspace_id: string;
  team_id: string;
  name: string;
  status: string;
}

export interface InvitationPreview {
  email: string;
  first_name: string;
  last_name: string;
  role_code: string;
  workspace_name: string;
  inviter_name: string;
  expires_at: string;
  status: "pending" | "accepted" | "expired" | "revoked";
}

export interface InvitationActivation {
  workspace: Workspace;
  auth: {
    member: Record<string, unknown>;
    access_token: string;
  };
}

export const listWorkspaces = () => request<Workspace[]>("/api/v1/workspaces");

export const createWorkspace = (name: string, description?: string) =>
  request<Workspace>("/api/v1/workspaces", {
    method: "POST",
    body: JSON.stringify({ name, ...(description ? { description } : {}) }),
  });

export const listMembers = (workspaceId: string) =>
  request<Member[]>(`/api/v1/workspaces/${workspaceId}/members`);

export const listInvitationRoles = (workspaceId: string) =>
  request<InvitationRole[]>(`/api/v1/workspaces/${workspaceId}/invitation-roles`);

export const changeMemberRole = (workspaceId: string, memberId: string, role_code: "ADMIN" | "EMPLOYEE") =>
  request<null>(`/api/v1/workspaces/${workspaceId}/members/${memberId}`, {
    method: "PATCH", body: JSON.stringify({ role_code }),
  });

export const removeMember = (workspaceId: string, memberId: string) =>
  request<null>(`/api/v1/workspaces/${workspaceId}/members/${memberId}`, { method: "DELETE" });

export const updateWorkspace = (workspaceId: string, input: { name: string; description: string }) =>
  request<Workspace>(`/api/v1/workspaces/${workspaceId}`, {
    method: "PATCH", body: JSON.stringify(input),
  });

export const inviteMember = (
  workspaceId: string,
  input: { first_name: string; last_name: string; email: string; role_code: string },
) =>
  request<InvitationResult>(`/api/v1/workspaces/${workspaceId}/invitations`, {
    method: "POST",
    body: JSON.stringify(input),
  });

export const listInvitations = (workspaceId: string) =>
  request<InvitationView[]>(`/api/v1/workspaces/${workspaceId}/invitations`);

export const resendInvitation = (workspaceId: string, invitationId: string) =>
  request<InvitationResult>(
    `/api/v1/workspaces/${workspaceId}/invitations/${invitationId}/resend`,
    { method: "POST" },
  );

export const revokeInvitation = (workspaceId: string, invitationId: string) =>
  request<null>(
    `/api/v1/workspaces/${workspaceId}/invitations/${invitationId}/revoke`,
    { method: "POST" },
  );

export const validateInvitation = (token: string) =>
  request<InvitationPreview>(`/api/v1/invitations/${token}`);

export const activateInvitation = (
  token: string,
  input: {
    first_name: string;
    last_name: string;
    temporary_password: string;
    new_password: string;
  },
) =>
  request<InvitationActivation>(`/api/v1/invitations/${token}/activate`, {
    method: "POST",
    body: JSON.stringify(input),
  });

export const acceptInvitation = (token: string) =>
  request<Workspace>(`/api/v1/invitations/${token}/accept`, { method: "POST" });

export const changePassword = (current_password: string, new_password: string) =>
  request<null>("/api/v1/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ current_password, new_password }),
  });

export const getWorkspace = (workspaceId: string) =>
  request<Workspace>(`/api/v1/workspaces/${workspaceId}`);

export const listWorkspaceTeams = (workspaceId: string) =>
  request<Team[]>(`/api/v1/workspaces/${workspaceId}/teams`);

export const createTeam = (workspaceId: string, name: string) =>
  request<Team>(`/api/v1/workspaces/${workspaceId}/teams`, {
    method: "POST",
    body: JSON.stringify({ name }),
  });


export const getWorkspaceImage = (workspaceId: string) =>
  request<{ image: string | null }>(`/api/v1/workspaces/${encodeURIComponent(workspaceId)}/image`);

export const updateWorkspaceImage = (workspaceId: string, image: string | null) =>
  request<{ image: string | null }>(`/api/v1/workspaces/${encodeURIComponent(workspaceId)}/image`, {
    method: "PUT", body: JSON.stringify({ image }),
  });
