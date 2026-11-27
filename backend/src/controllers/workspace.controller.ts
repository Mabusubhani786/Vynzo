import { randomBytes, randomUUID } from "node:crypto";
import { getEnv } from "@/config/env.ts";
import RestController from "@/helper/rest.controller.ts";
import identityController from "./identity.controller.ts";
import {
  findUserByEmail,
  findUserById,
} from "@/schemas/collections/user.schema.ts";
import { resolveRole } from "@/schemas/collections/role.schema.ts";
import {
  acceptInvitationAtomic,
  activateInvitationAtomic,
  addMembership,
  createInvitation,
  createWorkspace,
  findActiveInvitationByEmail,
  findInvitationById,
  findInvitationByTokenHash,
  findWorkspaceById,
  hasActiveMembership,
  listInvitations,
  listMembers,
  listWorkspacesForUser,
  resendInvitation,
  revokeInvitation,
  updateWorkspace,
  Workspace,
} from "@/schemas/collections/workspace.schema.ts";
import type { InvitationRecord } from "@/schemas/types/invitation.types.ts";
import type { Actor } from "@/schemas/types/user.types.ts";
import type {
  IWorkspace,
  WorkspaceRecord,
} from "@/schemas/types/workspace.types.ts";
import { hashPassword, verifyPassword } from "@/shared/auth/password.ts";
import { hashToken } from "@/shared/auth/token.ts";
import { sendInvitationEmail } from "@/shared/email/invitation.email.ts";
import { AppError } from "@/shared/errors/index.ts";

const APP_NAME = "vynzo";
const INVITABLE_ROLES = ["ADMIN", "EMPLOYEE"];
const MANAGER_ROLES = ["OWNER", "ADMIN"];

class WorkspaceController extends RestController<
  IWorkspace,
  Partial<IWorkspace>
> {
  protected override readonly model = Workspace;

  constructor() {
    super({
      tableName: "workspace",
      schema: "workspace",
      lookupID: "workspace_id",
    });
  }

  /** Membership is authoritative; the owner field also grants access to workspaces created at register. */
  private async findWorkspaceOr404(
    workspaceId: string
  ): Promise<WorkspaceRecord> {
    const workspace = await findWorkspaceById(workspaceId, APP_NAME);
    if (!workspace) throw new AppError(404, "not_found", "Workspace not found");
    return workspace;
  }

  private async requireRole(
    workspaceId: string,
    userId: string
  ): Promise<string> {
    const workspace = await this.findWorkspaceOr404(workspaceId);
    const members = await listMembers(workspaceId);
    const role = members.find((member) => member.user_id === userId)?.role_code;
    if (workspace.owner_user_id === userId) return "OWNER";
    if (!role) throw new AppError(404, "not_found", "Workspace not found");
    return role;
  }

  private async requireManager(
    workspaceId: string,
    userId: string
  ): Promise<void> {
    const role = await this.requireRole(workspaceId, userId);
    if (!MANAGER_ROLES.includes(role)) {
      throw new AppError(403, "forbidden", "Insufficient permissions");
    }
  }

  private invitationLink(token: string): string {
    return `${getEnv().FRONTEND_ORIGIN.replace(/\/$/, "")}/invitations/${token}`;
  }

  private invitationStatus(
    invitation: InvitationRecord
  ): "accepted" | "revoked" | "expired" | "pending" {
    if (invitation.accepted_at) return "accepted";
    if (invitation.revoked_at) return "revoked";
    if (invitation.expires_at.getTime() <= Date.now()) return "expired";
    return "pending";
  }

  private invitationView(invitation: InvitationRecord) {
    return {
      invitation_id: invitation.invitation_id,
      workspace_id: invitation.workspace_id,
      email: invitation.email,
      first_name: invitation.first_name,
      last_name: invitation.last_name,
      role_code: invitation.role_code,
      status: this.invitationStatus(invitation),
      invited_by_name: invitation.invited_by_name,
      created_date: invitation.created_date,
      expires_at: invitation.expires_at,
    };
  }

  private async usableInvitation(token: string): Promise<InvitationRecord> {
    const invitation = await findInvitationByTokenHash(hashToken(token));
    if (!invitation || invitation.revoked_at || invitation.accepted_at) {
      throw new AppError(404, "not_found", "Invitation unavailable");
    }
    if (invitation.expires_at.getTime() <= Date.now()) {
      throw new AppError(410, "gone", "Invitation expired");
    }
    return invitation;
  }

  public async createWorkspace(
    actor: Actor,
    input: { name: string; description?: string }
  ): Promise<WorkspaceRecord> {
    if (actor.role_code === "ADMIN") {
      throw new AppError(403, "forbidden", "Admins cannot create workspaces");
    }
    const workspace = await createWorkspace({
      workspace_id: randomUUID(),
      app_name: APP_NAME,
      name: input.name,
      owner_user_id: actor.user_id,
    });
    await addMembership({
      workspace_id: workspace.workspace_id,
      user_id: actor.user_id,
      role_code: "OWNER",
    });
    return workspace;
  }

  public listWorkspaces(actor: Actor) {
    return listWorkspacesForUser(APP_NAME, actor.user_id);
  }

  public async getWorkspace(
    actor: Actor,
    workspaceId: string
  ): Promise<WorkspaceRecord> {
    await this.requireRole(workspaceId, actor.user_id);
    return this.findWorkspaceOr404(workspaceId);
  }

  public async updateWorkspace(
    actor: Actor,
    workspaceId: string,
    patch: { name?: string; description?: string }
  ): Promise<WorkspaceRecord> {
    await this.requireManager(workspaceId, actor.user_id);
    const updated = await updateWorkspace(workspaceId, patch);
    if (!updated) throw new AppError(404, "not_found", "Workspace not found");
    return updated;
  }

  public async listMembers(actor: Actor, workspaceId: string) {
    await this.requireRole(workspaceId, actor.user_id);
    return listMembers(workspaceId);
  }

  public async createInvitation(
    actor: Actor,
    workspaceId: string,
    input: {
      email: string;
      first_name?: string | undefined;
      last_name?: string | undefined;
      role_code: string;
    }
  ): Promise<{ invitation: InvitationRecord; token: string; link: string }> {
    await this.requireManager(workspaceId, actor.user_id);
    if (!INVITABLE_ROLES.includes(input.role_code)) {
      throw new AppError(422, "validation_error", "Invalid role");
    }
    const email = input.email.trim().toLowerCase();
    if (await findActiveInvitationByEmail(workspaceId, email)) {
      throw new AppError(
        409,
        "conflict",
        "An active invitation already exists"
      );
    }

    const workspace = await this.findWorkspaceOr404(workspaceId);
    const token = randomBytes(32).toString("base64url");
    const temporaryPassword = randomBytes(12).toString("base64url");
    const invitation = await createInvitation({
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
      link: this.invitationLink(token),
      temporaryPassword,
    });

    return { invitation, token, link: this.invitationLink(token) };
  }

  public async validateInvitation(token: string) {
    const invitation = await this.usableInvitation(token);
    const workspace = await this.findWorkspaceOr404(invitation.workspace_id);
    return {
      email: invitation.email,
      first_name: invitation.first_name ?? "",
      last_name: invitation.last_name ?? "",
      role_code: invitation.role_code,
      workspace_name: workspace.name,
      inviter_name: invitation.invited_by_name ?? "The workspace owner",
      expires_at: invitation.expires_at.toISOString(),
      status: this.invitationStatus(invitation),
    };
  }

  public async activateInvitation(
    token: string,
    input: {
      first_name: string;
      last_name: string;
      temporary_password: string;
      new_password: string;
    }
  ) {
    const invitation = await this.usableInvitation(token);
    if (await findUserByEmail(invitation.email)) {
      throw new AppError(
        409,
        "conflict",
        "An account already exists. Sign in to accept the invitation."
      );
    }
    if (
      !(await verifyPassword(
        input.temporary_password,
        invitation.temp_password_hash ?? ""
      ))
    ) {
      throw new AppError(401, "unauthorized", "Invalid temporary password");
    }

    const role = await resolveRole(undefined, [invitation.role_code]);
    const userId = randomBytes(12).toString("hex");
    await activateInvitationAtomic({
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

    const user = await findUserById(userId);
    if (!user) throw new AppError(500, "internal_error", "Activation failed");
    const workspace = await this.findWorkspaceOr404(invitation.workspace_id);
    return {
      workspace,
      auth: await identityController.issueAuthForUser(user),
    };
  }

  public async acceptInvitation(
    actor: Actor,
    token: string
  ): Promise<WorkspaceRecord> {
    const invitation = await this.usableInvitation(token);
    if (invitation.email !== actor.email.trim().toLowerCase()) {
      throw new AppError(
        403,
        "forbidden",
        "Invitation was issued for another email"
      );
    }
    if (await hasActiveMembership(invitation.workspace_id, actor.user_id)) {
      throw new AppError(409, "conflict", "Already a member of this workspace");
    }
    const accepted = await acceptInvitationAtomic({
      invitation_id: invitation.invitation_id,
      workspace_id: invitation.workspace_id,
      user_id: actor.user_id,
      role_code: invitation.role_code,
    });
    if (!accepted)
      throw new AppError(409, "conflict", "Invitation is no longer available");
    return this.findWorkspaceOr404(invitation.workspace_id);
  }

  public async listInvitations(actor: Actor, workspaceId: string) {
    await this.requireManager(workspaceId, actor.user_id);
    const invitations = await listInvitations(workspaceId);
    return invitations.map((invitation) => this.invitationView(invitation));
  }

  public async resendInvitation(
    actor: Actor,
    workspaceId: string,
    invitationId: string
  ): Promise<{ invitation: InvitationRecord; link: string }> {
    await this.requireManager(workspaceId, actor.user_id);
    const invitation = await findInvitationById(invitationId);
    if (!invitation || invitation.workspace_id !== workspaceId) {
      throw new AppError(404, "not_found", "Invitation not found");
    }
    if (invitation.accepted_at || invitation.revoked_at) {
      throw new AppError(409, "conflict", "Invitation cannot be resent");
    }

    const token = randomBytes(32).toString("base64url");
    const temporaryPassword = randomBytes(12).toString("base64url");
    const updated = await resendInvitation({
      invitation_id: invitation.invitation_id,
      token_hash: hashToken(token),
      temp_password_hash: await hashPassword(temporaryPassword),
      expires_at: new Date(Date.now() + getEnv().INVITATION_TTL_SECONDS * 1000),
    });
    if (!updated)
      throw new AppError(409, "conflict", "Invitation is no longer available");

    const workspace = await this.findWorkspaceOr404(workspaceId);
    await sendInvitationEmail({
      to: updated.email,
      workspaceName: workspace.name,
      inviterName: actor.name ?? "The workspace owner",
      roleCode: updated.role_code,
      expiresAt: updated.expires_at,
      link: this.invitationLink(token),
      temporaryPassword,
    });
    return { invitation: updated, link: this.invitationLink(token) };
  }

  public async revokeInvitation(
    actor: Actor,
    workspaceId: string,
    invitationId: string
  ): Promise<void> {
    await this.requireManager(workspaceId, actor.user_id);
    const invitation = await findInvitationById(invitationId);
    if (!invitation || invitation.workspace_id !== workspaceId) {
      throw new AppError(404, "not_found", "Invitation not found");
    }
    await revokeInvitation(invitationId);
  }
}

export default new WorkspaceController();
