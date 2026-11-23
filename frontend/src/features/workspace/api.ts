import { request } from "@/lib/api.ts";

export interface Workspace {
  workspace_id: string;
  app_name: string;
  name: string;
  description?: string;
  owner_user_id: string;
  status: "active" | "archived";
}

export interface Member {
  workspace_id: string;
  user_id: string;
  role_code: string;
  status: "active" | "removed";
}

export interface InvitationResult {
  invitation: {
    invitation_id: string;
    workspace_id: string;
    email: string;
    role_code: string;
    expires_at: string;
  };
  token: string;
}

export interface Team {
  team_id: string;
  workspace_id: string;
  name: string;
  status: string;
}

export interface InvitationPreview {
  email: string;
  role_code: string;
  workspace_name: string;
}

export const listWorkspaces = () => request<Workspace[]>("/api/v1/workspaces");

export const createWorkspace = (name: string, description?: string) =>
  request<Workspace>("/api/v1/workspaces", {
    method: "POST",
    body: JSON.stringify({ name, ...(description ? { description } : {}) }),
  });

export const listMembers = (workspaceId: string) =>
  request<Member[]>(`/api/v1/workspaces/${workspaceId}/members`);

export const inviteMember = (workspaceId: string, email: string, role_code: string) =>
  request<InvitationResult>(`/api/v1/workspaces/${workspaceId}/invitations`, {
    method: "POST",
    body: JSON.stringify({ email, role_code }),
  });

export const revokeInvitation = (workspaceId: string, invitationId: string) =>
  request<null>(
    `/api/v1/workspaces/${workspaceId}/invitations/${invitationId}/revoke`,
    { method: "POST" },
  );

export const validateInvitation = (token: string) =>
  request<InvitationPreview>(`/api/v1/invitations/${token}`);

export const acceptInvitation = (token: string) =>
  request<Workspace>(`/api/v1/invitations/${token}/accept`, { method: "POST" });

export const getWorkspace = (workspaceId: string) =>
  request<Workspace>(`/api/v1/workspaces/${workspaceId}`);

export const listWorkspaceTeams = (workspaceId: string) =>
  request<Team[]>(`/api/v1/workspaces/${workspaceId}/teams`);

export const createTeam = (workspaceId: string, name: string) =>
  request<Team>(`/api/v1/workspaces/${workspaceId}/teams`, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
