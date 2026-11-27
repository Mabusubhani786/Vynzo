import { randomBytes, randomUUID } from "node:crypto";
import { getEnv } from "../../config/env.ts";
import { hashPassword, verifyPassword } from "../../shared/auth/password.ts";
import { hashToken } from "../../shared/auth/token.ts";
import { sendInvitationEmail } from "../../shared/email/invitation.email.ts";
import { AppError } from "../../shared/errors/index.ts";
import { issueAuthForUser } from "../identity/service.ts";
import { resolveRole } from "../identity/mongo.repository.ts";
import type { IdentityRepository } from "../identity/types.ts";
import type { InvitationRecord, WorkspaceRecord, WorkspaceRepository } from "./types.ts";

const APP_NAME = "vynzo";
const INVITABLE_ROLES = ["ADMIN", "EMPLOYEE"];
const MANAGER_ROLES = ["OWNER", "ADMIN"];

export interface Actor {
  user_id: string;
  email: string;
  name?: string;
  role_codes?: string[];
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

const invitationLink = (token: string): string =>
  `${getEnv().FRONTEND_ORIGIN.replace(/\/$/, "")}/invitations/${token}`;

const invitationStatus = (invitation: InvitationRecord): "accepted" | "revoked" | "expired" | "pending" => {
  if (invitation.accepted_at) return "accepted";
  if (invitation.revoked_at) return "revoked";
  if (invitation.expires_at.getTime() <= Date.now()) return "expired";
  return "pending";
};

const invitationView = (invitation: InvitationRecord) => ({
  invitation_id: invitation.invitation_id,
  workspace_id: invitation.workspace_id,
  email: invitation.email,
  first_name: invitation.first_name,
  last_name: invitation.last_name,
  role_code: invitation.role_code,
  status: invitationStatus(invitation),
  invited_by_name: invitation.invited_by_name,
  created_date: invitation.created_date,
  expires_at: invitation.expires_at,
});

export const createWorkspace = async (
  repo: WorkspaceRepository,
  actor: Actor,
  input: { name: string; description?: string },
): Promise<WorkspaceRecord> => {
  if (actor.role_codes?.includes("ADMIN")) {
    throw new AppError(403, "forbidden", "Admins cannot create workspaces");
  }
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
  input: { email: string; first_name?: string | undefined; last_name?: string | undefined; role_code: string },
): Promise<{ invitation: InvitationRecord; token: string; link: string }> => {
  await requireManager(repo, workspaceId, actor.user_id);
  if (!INVITABLE_ROLES.includes(input.role_code)) {
    throw new AppError(422, "validation_error", "Invalid role");
  }
  const email = input.email.trim().toLowerCase();
  if (await repo.findActiveInvitationByEmail(workspaceId, email)) {
    throw new AppError(409, "conflict", "An active invitation already exists");
  }

  const workspace = await findWorkspaceOr404(repo, workspaceId);
  const token = randomBytes(32).toString("base64url");
  const temporaryPassword = randomBytes(12).toString("base64url");
  const invitation = await repo.createInvitation({
    invitation_id: randomUUID(),
    workspace_id: workspaceId,
    email,
    first_name: (input.first_name ?? "Invited").trim(),
    last_name: (input.last_name ?? "User").trim(),
    role_code: input.role_code,
    token_hash: hashToken(token),
    temp_password_hash: await hashPassword(temporaryPassword),
    invited_by_name: actor.name ?? "The workspace owner",
    expires_at: new Date(Date.now() + getEnv().INVITATION_TTL_SECONDS * 1000),
    invited_by: actor.user_id,
  });

  await sendInvitationEmail({
    to: email,
    workspaceName: workspace.name,
    inviterName: actor.name ?? "The workspace owner",
    roleCode: input.role_code,
    expiresAt: invitation.expires_at,
    link: invitationLink(token),
    temporaryPassword,
  });

  return { invitation, token, link: invitationLink(token) };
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
    first_name: invitation.first_name ?? "",
    last_name: invitation.last_name ?? "",
    role_code: invitation.role_code,
    workspace_name: workspace.name,
    inviter_name: invitation.invited_by_name ?? "The workspace owner",
    expires_at: invitation.expires_at.toISOString(),
    status: invitationStatus(invitation),
  };
};

export const activateInvitation = async (
  repo: WorkspaceRepository,
  identityRepo: IdentityRepository,
  token: string,
  input: { first_name: string; last_name: string; temporary_password: string; new_password: string },
) => {
  const invitation = await usableInvitation(repo, token);
  if (await identityRepo.findUserByEmail(invitation.email)) {
    throw new AppError(409, "conflict", "An account already exists. Sign in to accept the invitation.");
  }
  if (!(await verifyPassword(input.temporary_password, invitation.temp_password_hash ?? ""))) {
    throw new AppError(401, "unauthorized", "Invalid temporary password");
  }

  const role = await resolveRole(undefined, [invitation.role_code]);
  const userId = randomBytes(12).toString("hex");
  await repo.activateInvitationAtomic({
    invitation_id: invitation.invitation_id,
    workspace_id: invitation.workspace_id,
    user_id: userId,
    user_id_value: randomUUID(),
    email: invitation.email,
    first_name: input.first_name.trim() || invitation.first_name || "Invited",
    last_name: input.last_name.trim() || invitation.last_name || "User",
    role_code: invitation.role_code,
    role_id: role.role_id,
    role_name: role.role_name,
    passwordHash: await hashPassword(input.new_password),
  });

  const user = await identityRepo.findUserById(userId);
  if (!user) throw new AppError(500, "internal_error", "Activation failed");
  const workspace = await findWorkspaceOr404(repo, invitation.workspace_id);
  return { workspace, auth: await issueAuthForUser(identityRepo, user) };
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
  if (await repo.hasActiveMembership(invitation.workspace_id, actor.user_id)) {
    throw new AppError(409, "conflict", "Already a member of this workspace");
  }
  const accepted = await repo.acceptInvitationAtomic({
    invitation_id: invitation.invitation_id,
    workspace_id: invitation.workspace_id,
    user_id: actor.user_id,
    role_code: invitation.role_code,
  });
  if (!accepted) throw new AppError(409, "conflict", "Invitation is no longer available");
  return findWorkspaceOr404(repo, invitation.workspace_id);
};

export const listInvitations = async (
  repo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
) => {
  await requireManager(repo, workspaceId, actor.user_id);
  const invitations = await repo.listInvitations(workspaceId);
  return invitations.map(invitationView);
};

export const resendInvitation = async (
  repo: WorkspaceRepository,
  actor: Actor,
  workspaceId: string,
  invitationId: string,
): Promise<{ invitation: InvitationRecord; link: string }> => {
  await requireManager(repo, workspaceId, actor.user_id);
  const invitation = await repo.findInvitationById(invitationId);
  if (!invitation || invitation.workspace_id !== workspaceId) {
    throw new AppError(404, "not_found", "Invitation not found");
  }
  if (invitation.accepted_at || invitation.revoked_at) {
    throw new AppError(409, "conflict", "Invitation cannot be resent");
  }

  const token = randomBytes(32).toString("base64url");
  const temporaryPassword = randomBytes(12).toString("base64url");
  const updated = await repo.resendInvitation({
    invitation_id: invitation.invitation_id,
    token_hash: hashToken(token),
    temp_password_hash: await hashPassword(temporaryPassword),
    expires_at: new Date(Date.now() + getEnv().INVITATION_TTL_SECONDS * 1000),
  });
  if (!updated) throw new AppError(409, "conflict", "Invitation is no longer available");

  const workspace = await findWorkspaceOr404(repo, workspaceId);
  await sendInvitationEmail({
    to: updated.email,
    workspaceName: workspace.name,
    inviterName: actor.name ?? "The workspace owner",
    roleCode: updated.role_code,
    expiresAt: updated.expires_at,
    link: invitationLink(token),
    temporaryPassword,
  });
  return { invitation: updated, link: invitationLink(token) };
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
