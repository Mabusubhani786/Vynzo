import { randomBytes, randomUUID } from "node:crypto";
import type { Prisma, Workspace as StoredWorkspace } from "@prisma/client";
import { getEnv } from "@/config/env.ts";
import { activeMember } from "@/infrastructure/db/prisma-filters.ts";
import { getPrisma, isPrismaError, prismaTransaction } from "@/infrastructure/db/prisma.ts";
import type { InvitationRecord } from "@/schemas/types/invitation.types.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import type {
  WorkspaceRecord,
} from "@/schemas/types/workspace.types.ts";
import { hashPassword, verifyPassword } from "@/shared/auth/password.ts";
import { hashToken } from "@/shared/auth/token.ts";
import { sendInvitationEmail } from "@/shared/email/invitation.email.ts";
import { AppError } from "@/shared/errors/index.ts";
import { recordWorkspaceActivity } from "@/shared/utils/workspace-activity.ts";
import { publishWorkspaceAccessChange } from "@/shared/realtime/project-events.ts";
import { decodeAttachment } from "./productivity.rules.ts";
import identityController from "./identity.controller.ts";
import invitationController from "./invitation.controller.ts";
import roleController from "./role.controller.ts";
import workspaceMembershipController from "./workspace_membership.controller.ts";

const APP_NAME = "vynzo";
export const WORKSPACE_INVITATION_ROLE_CODES = ["ADMIN", "EMPLOYEE"] as const;
const invitationRoleFilter = {
  app_name: APP_NAME,
  scope: "workspace",
  is_active: true,
} as const;
const MANAGER_ROLES = ["OWNER", "ADMIN"];

async function notifyInvitee(
  invitation: Pick<InvitationRecord, "email" | "invitation_id" | "workspace_id">,
  workspaceName: string,
  tx: Prisma.TransactionClient,
) {
  const recipient = await tx.member.findFirst({
    where: { email: invitation.email, ...activeMember },
    select: { member_id: true },
  });
  if (!recipient) return;
  const key = { member_id: recipient.member_id, event_id: `invitation:${invitation.invitation_id}` };
  await tx.memberNotification.upsert({
    where: { member_id_event_id: key },
    create: { ...key, kind: "workspace_invitation", notification_id: randomUUID(),
      workspace_id: invitation.workspace_id, invitation_id: invitation.invitation_id,
      title: `You're invited to ${workspaceName}` },
    update: {},
  });
}

class WorkspaceController {
  private toWorkspace(doc: Omit<StoredWorkspace, "image_data">): WorkspaceRecord {
    return {
      workspace_id: doc.workspace_id,
      app_name: doc.app_name,
      name: doc.name,
      ...(doc.description ? { description: doc.description } : {}),
      owner_member_id: doc.owner_member_id,
      status: doc.status === "active" ? "active" : "archived",
      total_projects: doc.total_projects ?? 0,
      total_members: doc.total_members ?? 0,
      created_by: doc.created_by ?? "System",
      updated_by: doc.updated_by ?? "System",
    };
  }

  public async findWorkspaceById(workspace_id: string, app_name: string): Promise<WorkspaceRecord | null> {
    const doc = await getPrisma().workspace.findUnique({
      where: { app_name_workspace_id: { app_name, workspace_id } },
      omit: { image_data: true },
    });
    return doc ? this.toWorkspace(doc) : null;
  }

  public async listWorkspacesForMember(app_name: string, member_id: string): Promise<WorkspaceRecord[]> {
    const prisma = getPrisma();
    const memberOf = await prisma.workspaceMembership.findMany({
      where: { app_name, member_id, status: "active" }, select: { workspace_id: true },
    });
    const docs = await prisma.workspace.findMany({
      where: { app_name, status: "active", OR: [
        { owner_member_id: member_id }, { workspace_id: { in: memberOf.map(({ workspace_id }) => workspace_id) } },
      ] },
      omit: { image_data: true },
    });
    return docs.map((doc) => this.toWorkspace(doc));
  }

  public async updateWorkspaceRecord(workspace_id: string, patch: { name?: string; description?: string }) {
    try {
      const doc = await getPrisma().workspace.update({
        where: { app_name_workspace_id: { app_name: APP_NAME, workspace_id }, status: "active" },
        data: {
          ...(patch.name !== undefined && { name: patch.name.trim() }),
          ...(patch.description !== undefined && { description: patch.description.trim() }),
        },
        omit: { image_data: true },
      });
      return this.toWorkspace(doc);
    } catch (error) {
      if (isPrismaError(error, "P2025")) return null;
      throw error;
    }
  }

  /** Membership is authoritative; the owner field also grants access to workspaces created at register. */
  private async findWorkspaceOr404(
    workspaceId: string
  ): Promise<WorkspaceRecord> {
    const workspace = await this.findWorkspaceById(workspaceId, APP_NAME);
    if (!workspace || workspace.status !== "active") throw new AppError(404, "not_found", "Workspace not found");
    return workspace;
  }

  private async requireRole(
    workspaceId: string,
    memberId: string
  ): Promise<string> {
    const workspace = await this.findWorkspaceOr404(workspaceId);
    if (workspace.owner_member_id === memberId) return "OWNER";
    const membership = await getPrisma().workspaceMembership.findFirst({
      where: { app_name: APP_NAME, workspace_id: workspaceId, member_id: memberId, status: "active" },
      select: { role_code: true },
    });
    if (!membership) throw new AppError(404, "not_found", "Workspace not found");
    return membership.role_code;
  }

  private async requireManager(
    workspaceId: string,
    memberId: string
  ): Promise<void> {
    const role = await this.requireRole(workspaceId, memberId);
    if (!MANAGER_ROLES.includes(role)) {
      throw new AppError(403, "forbidden", "Insufficient permissions");
    }
  }

  private invitationLink(token: string): string {
    const origin = getEnv().FRONTEND_ORIGIN.split(",")[0]!.trim();
    return new URL(`/invitations/${token}`, origin).href;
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
    const invitation = await invitationController.findInvitationByTokenHash(
      hashToken(token)
    );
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
    const workspaceId = randomUUID();
    await prismaTransaction(async (session) => {
      await session.workspace.create({
        data: {
          workspace_id: workspaceId,
          name: input.name.trim(),
          ...(input.description !== undefined && { description: input.description.trim() }),
          owner_member_id: actor.member_id,
        },
      });
      await workspaceMembershipController.addMembershipInSession(session, {
        workspace_id: workspaceId,
        member_id: actor.member_id,
        role_code: "OWNER",
      });
    });
    recordWorkspaceActivity(workspaceId, actor.member_id, "workspace.created", workspaceId);
    return this.findWorkspaceOr404(workspaceId);
  }

  public listWorkspaces(actor: Actor) {
    return this.listWorkspacesForMember(APP_NAME, actor.member_id);
  }

  public async getWorkspace(
    actor: Actor,
    workspaceId: string
  ): Promise<WorkspaceRecord> {
    await this.requireRole(workspaceId, actor.member_id);
    return this.findWorkspaceOr404(workspaceId);
  }

  public async updateWorkspace(
    actor: Actor,
    workspaceId: string,
    patch: { name?: string; description?: string }
  ): Promise<WorkspaceRecord> {
    await this.requireManager(workspaceId, actor.member_id);
    const updated = await this.updateWorkspaceRecord(workspaceId, patch);
    if (!updated) throw new AppError(404, "not_found", "Workspace not found");
    recordWorkspaceActivity(workspaceId, actor.member_id, "workspace.updated", workspaceId);
    return updated;
  }

  public async getImage(actor: Actor, workspaceId: string) {
    await this.requireRole(workspaceId, actor.member_id);
    const workspace = await getPrisma().workspace.findUnique({
      where: { app_name_workspace_id: { app_name: APP_NAME, workspace_id: workspaceId }, status: "active" },
      select: { image_data: true },
    });
    return { image: workspace?.image_data ?? null };
  }

  public async updateImage(actor: Actor, workspaceId: string, image: string | null) {
    await this.requireManager(workspaceId, actor.member_id);
    if (image !== null) {
      const match = /^data:(image\/(png|jpeg));base64,([a-zA-Z0-9+/=]+)$/.exec(image);
      if (!match) throw new AppError(422, "validation_error", "Choose a PNG or JPEG image");
      const { bytes } = decodeAttachment({ name: `workspace.${match[2]}`, content_type: match[1]!, data: match[3]! });
      if (bytes.length > 256 * 1024) throw new AppError(422, "validation_error", "Choose an image up to 256 KB");
    }
    const { count } = await getPrisma().workspace.updateMany({
      where: { app_name: APP_NAME, workspace_id: workspaceId, status: "active" },
      data: { image_data: image === null ? { unset: true } : image },
    });
    if (!count) throw new AppError(404, "not_found", "Workspace not found");
    recordWorkspaceActivity(workspaceId, actor.member_id, "workspace.image_updated", workspaceId);
    return { image };
  }

  public async listMembers(actor: Actor, workspaceId: string) {
    await this.requireRole(workspaceId, actor.member_id);
    const workspace = await this.findWorkspaceOr404(workspaceId);
    const members = await workspaceMembershipController.listMembers(workspaceId);
    if (!members.some((member) => member.member_id === workspace.owner_member_id)) {
      members.unshift({ workspace_id: workspaceId, member_id: workspace.owner_member_id, role_code: "OWNER", status: "active" });
    }
    const profiles = await identityController.resolveMembers(members.map((member) => member.member_id), undefined);
    return members.map((member) => ({ ...member, name: profiles.get(member.member_id)?.name ?? "" }));
  }

  public async changeMember(actor: Actor, workspaceId: string, memberId: string, role?: typeof WORKSPACE_INVITATION_ROLE_CODES[number]) {
    const actorRole = await this.requireRole(workspaceId, actor.member_id);
    if (actorRole !== "OWNER" && (actorRole !== "ADMIN" || role || actor.member_id === memberId)) {
      throw new AppError(403, "forbidden", "Insufficient permissions to change membership");
    }
    const workspace = await this.findWorkspaceOr404(workspaceId);
    if (workspace.owner_member_id === memberId) throw new AppError(422, "validation_error", "The workspace owner cannot be changed here");
    await prismaTransaction(async (session) => {
      const { count } = await session.workspaceMembership.updateMany({
        where: { app_name: APP_NAME, workspace_id: workspaceId, member_id: memberId, status: "active",
          ...(actorRole === "ADMIN" ? { role_code: { notIn: ["OWNER", "ADMIN"] } } : {}) },
        data: role ? { role_code: role } : { status: "removed" },
      });
      if (!count) throw new AppError(404, "not_found", "Member not found");
      if (!role) {
        await session.workspace.updateMany({
          where: { app_name: APP_NAME, workspace_id: workspaceId, total_members: { gt: 0 } },
          data: { total_members: { decrement: 1 } },
        });
      }
      await recordWorkspaceActivity(workspaceId, actor.member_id, role ? "member.role_changed" : "member.removed", memberId, session);
    });
    publishWorkspaceAccessChange({ workspaceId, memberId, removed: !role });
  }

  public async listInvitationRoles(actor: Actor, workspaceId: string) {
    await this.requireManager(workspaceId, actor.member_id);
    return getPrisma().role.findMany({
      where: { ...invitationRoleFilter, code: { in: [...WORKSPACE_INVITATION_ROLE_CODES] } },
      select: { code: true, name: true },
      orderBy: [{ role_number: "asc" }, { code: "asc" }],
    });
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
  ): Promise<{ invitation: InvitationRecord; token: string; link: string; temporary_password?: string }> {
    await this.requireManager(workspaceId, actor.member_id);
    if (!WORKSPACE_INVITATION_ROLE_CODES.some((code) => code === input.role_code)
      || !await getPrisma().role.findFirst({
        where: { ...invitationRoleFilter, code: input.role_code },
        select: { id: true },
      })) {
      throw new AppError(422, "validation_error", "Invalid role");
    }
    const email = input.email.trim().toLowerCase();
    const workspace = await this.findWorkspaceOr404(workspaceId);
    const token = randomBytes(32).toString("base64url");
    const temporaryPassword = randomBytes(12).toString("base64url");
    const invitationInput = {
      invitation_id: randomUUID(),
      workspace_id: workspaceId,
      email,
      first_name: (input.first_name ?? "Invited").trim(),
      last_name: (input.last_name ?? "Member").trim(),
      role_code: input.role_code,
      token_hash: hashToken(token),
      temp_password_hash: await hashPassword(temporaryPassword),
      invited_by_name: actor.name ?? "The workspace owner",
      expires_at: new Date(Date.now() + getEnv().INVITATION_TTL_SECONDS * 1000),
      invited_by: actor.member_id,
    };
    await prismaTransaction(async (session) => {
      const { count } = await session.workspace.updateMany({
        where: { app_name: APP_NAME, workspace_id: workspaceId, status: "active" },
        data: { updated_date: new Date() },
      });
      if (!count) throw new AppError(404, "not_found", "Workspace not found");
      if (await invitationController.findActiveInvitationByEmail(workspaceId, email, session)) {
        throw new AppError(409, "conflict", "An active invitation already exists");
      }
      await invitationController.createInvitation(invitationInput, session);
      await notifyInvitee(invitationInput, workspace.name, session);
      await recordWorkspaceActivity(workspaceId, actor.member_id, "invitation.created", invitationInput.invitation_id, session);
    });

    const delivery = await sendInvitationEmail({
      to: email,
      workspaceName: workspace.name,
      inviterName: actor.name ?? "The workspace owner",
      roleCode: input.role_code,
      expiresAt: invitationInput.expires_at,
      link: this.invitationLink(token),
      temporaryPassword,
    });
    const invitation = await invitationController.findInvitationById(invitationInput.invitation_id);
    if (!invitation) throw new AppError(500, "internal_error", "Invitation could not be loaded");

    return { invitation, token, link: this.invitationLink(token), ...(delivery === "link" && { temporary_password: temporaryPassword }) };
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
    if (await identityController.findMemberByEmail(invitation.email)) {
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

    const role = await roleController.resolveRole(undefined, [
      invitation.role_code,
    ]);
    const memberId = randomBytes(12).toString("hex");
    await invitationController.activateInvitationAtomic({
      invitation_id: invitation.invitation_id,
      token_hash: invitation.token_hash,
      workspace_id: invitation.workspace_id,
      member_id: memberId,
      member_id_value: randomUUID(),
      email: invitation.email,
      first_name: input.first_name.trim() || invitation.first_name || "Invited",
      last_name: input.last_name.trim() || invitation.last_name || "Member",
      role_code: invitation.role_code,
      role_id: role.role_id,
      role_name: role.role_name,
      passwordHash: await hashPassword(input.new_password),
    });

    const member = await identityController.findMemberById(memberId);
    if (!member) throw new AppError(500, "internal_error", "Activation failed");
    const workspace = await this.findWorkspaceOr404(invitation.workspace_id);
    return {
      workspace,
      auth: await identityController.issueAuthForMember(member),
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
    if (
      await workspaceMembershipController.hasActiveMembership(
        invitation.workspace_id,
        actor.member_id
      )
    ) {
      throw new AppError(409, "conflict", "Already a member of this workspace");
    }
    const accepted = await invitationController.acceptInvitationAtomic({
      invitation_id: invitation.invitation_id,
      token_hash: invitation.token_hash,
      workspace_id: invitation.workspace_id,
      member_id: actor.member_id,
      role_code: invitation.role_code,
    });
    if (!accepted)
      throw new AppError(409, "conflict", "Invitation is no longer available");
    return this.findWorkspaceOr404(invitation.workspace_id);
  }

  public async listInvitations(actor: Actor, workspaceId: string) {
    await this.requireManager(workspaceId, actor.member_id);
    const invitations = await invitationController.listInvitations(workspaceId);
    return invitations.map((invitation) => this.invitationView(invitation));
  }

  public async resendInvitation(
    actor: Actor,
    workspaceId: string,
    invitationId: string
  ): Promise<{ invitation: InvitationRecord; link: string; token: string; temporary_password?: string }> {
    await this.requireManager(workspaceId, actor.member_id);
    const invitation = await invitationController.findInvitationById(
      invitationId
    );
    if (!invitation || invitation.workspace_id !== workspaceId) {
      throw new AppError(404, "not_found", "Invitation not found");
    }
    if (invitation.accepted_at || invitation.revoked_at) {
      throw new AppError(409, "conflict", "Invitation cannot be resent");
    }

    const token = randomBytes(32).toString("base64url");
    const temporaryPassword = randomBytes(12).toString("base64url");
    const workspace = await this.findWorkspaceOr404(workspaceId);
    const patch = {
      invitation_id: invitation.invitation_id,
      token_hash: hashToken(token),
      temp_password_hash: await hashPassword(temporaryPassword),
      expires_at: new Date(Date.now() + getEnv().INVITATION_TTL_SECONDS * 1000),
    };
    let updated!: InvitationRecord;
    await prismaTransaction(async (session) => {
      const renewed = await invitationController.resendInvitation(patch, session);
      if (!renewed) throw new AppError(409, "conflict", "Invitation is no longer available");
      await notifyInvitee(renewed, workspace.name, session);
      await recordWorkspaceActivity(workspaceId, actor.member_id, "invitation.resent", invitationId, session);
      updated = renewed;
    });

    const delivery = await sendInvitationEmail({
      to: updated.email,
      workspaceName: workspace.name,
      inviterName: actor.name ?? "The workspace owner",
      roleCode: updated.role_code,
      expiresAt: updated.expires_at,
      link: this.invitationLink(token),
      temporaryPassword,
    });
    return {
      invitation: updated,
      link: this.invitationLink(token),
      token,
      ...(delivery === "link" && { temporary_password: temporaryPassword }),
    };
  }

  public async revokeInvitation(
    actor: Actor,
    workspaceId: string,
    invitationId: string
  ): Promise<void> {
    await this.requireManager(workspaceId, actor.member_id);
    const invitation = await invitationController.findInvitationById(
      invitationId
    );
    if (!invitation || invitation.workspace_id !== workspaceId) {
      throw new AppError(404, "not_found", "Invitation not found");
    }
    await prismaTransaction(async (session) => {
      await invitationController.revokeInvitation(invitationId, session);
      await recordWorkspaceActivity(workspaceId, actor.member_id, "invitation.revoked", invitationId, session);
    });
  }
}

export default new WorkspaceController();
