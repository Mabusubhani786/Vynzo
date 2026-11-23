import { randomBytes, randomUUID } from "node:crypto";
import { hashToken } from "../../shared/auth/token.ts";
import { AppError } from "../../shared/errors/index.ts";
import type { InvitationRecord, WorkspaceRecord, WorkspaceRepository } from "./types.ts";

const APP_NAME = "vynzo";
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const INVITABLE_ROLES = ["ADMIN", "MEMBER", "VIEWER"];
const MANAGER_ROLES = ["OWNER", "ADMIN"];

export interface Actor {
  user_id: string;
  email: string;
}

const findWorkspaceOr404 = async (
  repo: WorkspaceRepository,
  workspaceId: string,
): Promise<WorkspaceRecord> => {
  const workspace = await repo.findWorkspaceById(workspaceId, APP_NAME);
  if (!workspace) throw new AppError(404, "not_found", "Workspace not found");
  return workspace;
};

/** Membership is authoritative; the owner field also grants access to workspaces created at register. */
const requireRole = async (
  repo: WorkspaceRepository,
  workspaceId: string,
  userId: string,
): Promise<string> => {
  const workspace = await findWorkspaceOr404(repo, workspaceId);
  const members = await repo.listMembers(workspaceId);
  const role = members.find((member) => member.user_id === userId)?.role_code;
  if (workspace.owner_user_id === userId) return "OWNER";
  if (!role) throw new AppError(404, "not_found", "Workspace not found");
  return role;
};

const requireManager = async (
  repo: WorkspaceRepository,
  workspaceId: string,
  userId: string,
): Promise<void> => {
  const role = await requireRole(repo, workspaceId, userId);
  if (!MANAGER_ROLES.includes(role)) {
    throw new AppError(403, "forbidden", "Insufficient permissions");
  }
};

export const createWorkspace = async (
  repo: WorkspaceRepository,
  actor: Actor,
  input: { name: string; description?: string },
): Promise<WorkspaceRecord> => {
  const workspace = await repo.createWorkspace({
    workspace_id: randomUUID(),
    app_name: APP_NAME,
    name: input.name,
    owner_user_id: actor.user_id,
  });
  await repo.addMembership({
    workspace_id: workspace.workspace_id,
    user_id: actor.user_id,
    role_code: "OWNER",
  });
  return workspace;
};

export const listWorkspaces = (repo: WorkspaceRepository, actor: Actor) =>
  repo.listWorkspacesForUser(APP_NAME, actor.user_id);

export const getWorkspace = (
  repo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
) => requireRole(repo, workspaceId, actor.user_id).then(() => findWorkspaceOr404(repo, workspaceId));

export const updateWorkspace = async (
  repo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
  patch: { name?: string; description?: string },
): Promise<WorkspaceRecord> => {
  await requireManager(repo, workspaceId, actor.user_id);
  const updated = await repo.updateWorkspace(workspaceId, patch);
  if (!updated) throw new AppError(404, "not_found", "Workspace not found");
  return updated;
};

export const listMembers = async (
  repo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
) => {
  await requireRole(repo, workspaceId, actor.user_id);
  return repo.listMembers(workspaceId);
};

export const createInvitation = async (
  repo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
  input: { email: string; role_code: string },
): Promise<{ invitation: InvitationRecord; token: string }> => {
  await requireManager(repo, workspaceId, actor.user_id);
  if (!INVITABLE_ROLES.includes(input.role_code)) {
    throw new AppError(422, "validation_error", "Invalid role");
  }
  const email = input.email.trim().toLowerCase();
  if (await repo.findActiveInvitationByEmail(workspaceId, email)) {
    throw new AppError(409, "conflict", "An active invitation already exists");
  }
  const token = randomBytes(32).toString("base64url");
  const invitation = await repo.createInvitation({
    invitation_id: randomUUID(),
    workspace_id: workspaceId,
    email,
    role_code: input.role_code,
    token_hash: hashToken(token),
    expires_at: new Date(Date.now() + INVITATION_TTL_MS),
    invited_by: actor.user_id,
  });
  return { invitation, token };
};

const usableInvitation = async (
  repo: WorkspaceRepository,
  token: string,
): Promise<InvitationRecord> => {
  const invitation = await repo.findInvitationByTokenHash(hashToken(token));
  if (!invitation || invitation.revoked_at || invitation.accepted_at) {
    throw new AppError(404, "not_found", "Invitation unavailable");
  }
  if (invitation.expires_at.getTime() <= Date.now()) {
    throw new AppError(410, "gone", "Invitation expired");
  }
  return invitation;
};

export const validateInvitation = async (repo: WorkspaceRepository, token: string) => {
  const invitation = await usableInvitation(repo, token);
  const workspace = await findWorkspaceOr404(repo, invitation.workspace_id);
  return {
    email: invitation.email,
    role_code: invitation.role_code,
    workspace_name: workspace.name,
  };
};

export const acceptInvitation = async (
  repo: WorkspaceRepository,
  actor: Actor,
  token: string,
): Promise<WorkspaceRecord> => {
  const invitation = await usableInvitation(repo, token);
  if (invitation.email !== actor.email.trim().toLowerCase()) {
    throw new AppError(403, "forbidden", "Invitation was issued for another email");
  }
  await repo.addMembership({
    workspace_id: invitation.workspace_id,
    user_id: actor.user_id,
    role_code: invitation.role_code,
  });
  await repo.markInvitationAccepted(invitation.invitation_id);
  return findWorkspaceOr404(repo, invitation.workspace_id);
};

export const revokeInvitation = async (
  repo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
  invitationId: string,
): Promise<void> => {
  await requireManager(repo, workspaceId, actor.user_id);
  const invitation = await repo.findInvitationById(invitationId);
  if (!invitation || invitation.workspace_id !== workspaceId) {
    throw new AppError(404, "not_found", "Invitation not found");
  }
  await repo.revokeInvitation(invitationId);
};
