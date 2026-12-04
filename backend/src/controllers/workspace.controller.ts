import { randomBytes, randomUUID } from "node:crypto";
import mongoose, { type ClientSession } from "mongoose";
import { getEnv } from "@/config/env.ts";
import RestController from "@/helper/rest.controller.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import { User } from "@/schemas/collections/user.schema.ts";
import { UserNotification } from "@/schemas/collections/collaboration.schema.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace_membership.schema.ts";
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
import { recordWorkspaceActivity } from "@/shared/utils/workspace-activity.ts";
import { publishWorkspaceAccessChange } from "@/shared/realtime/project-events.ts";
import { decodeAttachment } from "./productivity.rules.ts";
import identityController from "./identity.controller.ts";
import invitationController from "./invitation.controller.ts";
import roleController from "./role.controller.ts";
import workspaceMembershipController from "./workspace_membership.controller.ts";

const APP_NAME = "vynzo";
const INVITABLE_ROLES = ["ADMIN", "EMPLOYEE"];
const MANAGER_ROLES = ["OWNER", "ADMIN"];

async function notifyInvitee(
  invitation: Pick<InvitationRecord, "email" | "invitation_id" | "workspace_id">,
  workspaceName: string,
  session: ClientSession,
) {
  const recipient = await User.findOne({ email: invitation.email, is_active: { $ne: false } })
    .select("user_id").session(session).lean().exec();
  if (!recipient) return;
  await UserNotification.updateOne(
    { user_id: recipient.user_id, event_id: `invitation:${invitation.invitation_id}` },
    { $setOnInsert: { kind: "workspace_invitation", notification_id: randomUUID(),
      workspace_id: invitation.workspace_id, invitation_id: invitation.invitation_id,
      title: `You're invited to ${workspaceName}` } },
    { upsert: true, session },
  ).exec();
}

interface RawWorkspace {
  workspace_id: string;
  app_name: string;
  name: string;
  description?: string;
  owner_user_id: string;
  status: "active" | "archived";
  total_projects?: number;
  total_members?: number;
  created_by?: string;
  updated_by?: string;
}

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

  private toWorkspace(doc: RawWorkspace): WorkspaceRecord {
    return {
      workspace_id: doc.workspace_id,
      app_name: doc.app_name,
      name: doc.name,
      ...(doc.description ? { description: doc.description } : {}),
      owner_user_id: doc.owner_user_id,
      status: doc.status,
      total_projects: doc.total_projects ?? 0,
      total_members: doc.total_members ?? 0,
      created_by: doc.created_by ?? "System",
      updated_by: doc.updated_by ?? "System",
    };
  }

  /** Query method; renamed from createWorkspace to avoid the route-facing business method. */
  public async insertWorkspace(input: {
    workspace_id: string;
    app_name: string;
    name: string;
    description?: string;
    owner_user_id: string;
  }, session: mongoose.ClientSession): Promise<WorkspaceRecord> {
    const doc = await new Workspace(input).save({ session });
    return this.toWorkspace(doc.toObject() as RawWorkspace);
  }

  public async findWorkspaceById(
    workspace_id: string,
    _app_name: string
  ): Promise<WorkspaceRecord | null> {
    const doc = await Workspace.findOne({ workspace_id }).lean().exec();
    return doc ? this.toWorkspace(doc as RawWorkspace) : null;
  }

  public async listWorkspacesForUser(
    app_name: string,
    user_id: string
  ): Promise<WorkspaceRecord[]> {
    const memberOf = await WorkspaceMembership.find({
      app_name,
      user_id,
      status: "active",
    })
      .lean()
      .exec();
    const ids = memberOf.map((membership) => membership.workspace_id);
    const docs = await Workspace.find({
      app_name,
      status: "active",
      $or: [{ owner_user_id: user_id }, { workspace_id: { $in: ids } }],
    })
      .lean()
      .exec();
    return docs.map((doc) => this.toWorkspace(doc as RawWorkspace));
  }

  public async updateWorkspaceRecord(
    workspace_id: string,
    patch: { name?: string; description?: string }
  ): Promise<WorkspaceRecord | null> {
    const doc = await Workspace.findOneAndUpdate(
      { workspace_id },
      { $set: patch },
      { new: true, runValidators: true, lean: true }
    ).exec();
    return doc ? this.toWorkspace(doc as RawWorkspace) : null;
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
    userId: string
  ): Promise<string> {
    const workspace = await this.findWorkspaceOr404(workspaceId);
    if (workspace.owner_user_id === userId) return "OWNER";
    const membership = await WorkspaceMembership.findOne({ workspace_id: workspaceId, user_id: userId, status: "active" })
      .select("role_code").lean().exec();
    if (!membership) throw new AppError(404, "not_found", "Workspace not found");
    return membership.role_code;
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
    await mongoose.connection.transaction(async (session) => {
      await this.insertWorkspace({
        workspace_id: workspaceId,
        app_name: APP_NAME,
        ...input,
        owner_user_id: actor.user_id,
      }, session);
      await workspaceMembershipController.addMembershipInSession(session, {
        workspace_id: workspaceId,
        user_id: actor.user_id,
        role_code: "OWNER",
      });
    });
    recordWorkspaceActivity(workspaceId, actor.user_id, "workspace.created", workspaceId);
    return this.findWorkspaceOr404(workspaceId);
  }

  public listWorkspaces(actor: Actor) {
    return this.listWorkspacesForUser(APP_NAME, actor.user_id);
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
    const updated = await this.updateWorkspaceRecord(workspaceId, patch);
    if (!updated) throw new AppError(404, "not_found", "Workspace not found");
    recordWorkspaceActivity(workspaceId, actor.user_id, "workspace.updated", workspaceId);
    return updated;
  }

  public async getImage(actor: Actor, workspaceId: string) {
    await this.requireRole(workspaceId, actor.user_id);
    const workspace = await Workspace.findOne({ app_name: APP_NAME, workspace_id: workspaceId, status: "active" })
      .select("+image_data").lean().exec();
    return { image: workspace?.image_data ?? null };
  }

  public async updateImage(actor: Actor, workspaceId: string, image: string | null) {
    await this.requireManager(workspaceId, actor.user_id);
    if (image !== null) {
      const match = /^data:(image\/(png|jpeg));base64,([a-zA-Z0-9+/=]+)$/.exec(image);
      if (!match) throw new AppError(422, "validation_error", "Choose a PNG or JPEG image");
      const { bytes } = decodeAttachment({ name: `workspace.${match[2]}`, content_type: match[1]!, data: match[3]! });
      if (bytes.length > 256 * 1024) throw new AppError(422, "validation_error", "Choose an image up to 256 KB");
    }
    const result = await Workspace.updateOne(
      { app_name: APP_NAME, workspace_id: workspaceId, status: "active" },
      image === null ? { $unset: { image_data: "" } } : { $set: { image_data: image } },
    ).exec();
    if (!result.matchedCount) throw new AppError(404, "not_found", "Workspace not found");
    recordWorkspaceActivity(workspaceId, actor.user_id, "workspace.image_updated", workspaceId);
    return { image };
  }

  public async listMembers(actor: Actor, workspaceId: string) {
    await this.requireRole(workspaceId, actor.user_id);
    const workspace = await this.findWorkspaceOr404(workspaceId);
    const members = await workspaceMembershipController.listMembers(workspaceId);
    if (!members.some((member) => member.user_id === workspace.owner_user_id)) {
      members.unshift({ workspace_id: workspaceId, user_id: workspace.owner_user_id, role_code: "OWNER", status: "active" });
    }
    const users = await identityController.resolveMembers(members.map((member) => member.user_id), undefined);
    return members.map((member) => ({ ...member, name: users.get(member.user_id)?.name ?? "" }));
  }

  public async changeMember(actor: Actor, workspaceId: string, userId: string, role?: "ADMIN" | "EMPLOYEE") {
    const actorRole = await this.requireRole(workspaceId, actor.user_id);
    if (actorRole !== "OWNER" && (actorRole !== "ADMIN" || role || actor.user_id === userId)) {
      throw new AppError(403, "forbidden", "Insufficient permissions to change membership");
    }
    const workspace = await this.findWorkspaceOr404(workspaceId);
    if (workspace.owner_user_id === userId) throw new AppError(422, "validation_error", "The workspace owner cannot be changed here");
    await mongoose.connection.transaction(async (session) => {
      const result = await WorkspaceMembership.updateOne(
        { workspace_id: workspaceId, user_id: userId, status: "active",
          ...(actorRole === "ADMIN" ? { role_code: { $nin: ["OWNER", "ADMIN"] } } : {}) },
        { $set: role ? { role_code: role } : { status: "removed" } },
        { session },
      );
      if (!result.matchedCount) throw new AppError(404, "not_found", "Member not found");
      if (!role) {
        await Workspace.updateOne({ workspace_id: workspaceId, total_members: { $gt: 0 } }, { $inc: { total_members: -1 } }, { session });
      }
      await recordWorkspaceActivity(workspaceId, actor.user_id, role ? "member.role_changed" : "member.removed", userId, session);
    });
    publishWorkspaceAccessChange({ workspaceId, userId, removed: !role });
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
    await this.requireManager(workspaceId, actor.user_id);
    if (!INVITABLE_ROLES.includes(input.role_code)) {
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
      last_name: (input.last_name ?? "User").trim(),
      role_code: input.role_code,
      token_hash: hashToken(token),
      temp_password_hash: await hashPassword(temporaryPassword),
      invited_by_name: actor.name ?? "The workspace owner",
      expires_at: new Date(Date.now() + getEnv().INVITATION_TTL_SECONDS * 1000),
      invited_by: actor.user_id,
    };
    await mongoose.connection.transaction(async (session) => {
      await Workspace.updateOne({ workspace_id: workspaceId }, { $currentDate: { updated_date: true } }, { session }).exec();
      if (await invitationController.findActiveInvitationByEmail(workspaceId, email, session)) {
        throw new AppError(409, "conflict", "An active invitation already exists");
      }
      await invitationController.createInvitation(invitationInput, session);
      await notifyInvitee(invitationInput, workspace.name, session);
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
    recordWorkspaceActivity(workspaceId, actor.user_id, "invitation.created", invitation.invitation_id);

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
    if (await identityController.findUserByEmail(invitation.email)) {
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
    const userId = randomBytes(12).toString("hex");
    await invitationController.activateInvitationAtomic({
      invitation_id: invitation.invitation_id,
      token_hash: invitation.token_hash,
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

    const user = await identityController.findUserById(userId);
    if (!user) throw new AppError(500, "internal_error", "Activation failed");
    const workspace = await this.findWorkspaceOr404(invitation.workspace_id);
    recordWorkspaceActivity(workspace.workspace_id, user.user_id, "invitation.accepted", invitation.invitation_id);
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
    if (
      await workspaceMembershipController.hasActiveMembership(
        invitation.workspace_id,
        actor.user_id
      )
    ) {
      throw new AppError(409, "conflict", "Already a member of this workspace");
    }
    const accepted = await invitationController.acceptInvitationAtomic({
      invitation_id: invitation.invitation_id,
      token_hash: invitation.token_hash,
      workspace_id: invitation.workspace_id,
      user_id: actor.user_id,
      role_code: invitation.role_code,
    });
    if (!accepted)
      throw new AppError(409, "conflict", "Invitation is no longer available");
    recordWorkspaceActivity(invitation.workspace_id, actor.user_id, "invitation.accepted", invitation.invitation_id);
    return this.findWorkspaceOr404(invitation.workspace_id);
  }

  public async listInvitations(actor: Actor, workspaceId: string) {
    await this.requireManager(workspaceId, actor.user_id);
    const invitations = await invitationController.listInvitations(workspaceId);
    return invitations.map((invitation) => this.invitationView(invitation));
  }

  public async resendInvitation(
    actor: Actor,
    workspaceId: string,
    invitationId: string
  ): Promise<{ invitation: InvitationRecord; link: string; token: string; temporary_password?: string }> {
    await this.requireManager(workspaceId, actor.user_id);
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
    await mongoose.connection.transaction(async (session) => {
      const renewed = await invitationController.resendInvitation(patch, session);
      if (!renewed) throw new AppError(409, "conflict", "Invitation is no longer available");
      await notifyInvitee(renewed, workspace.name, session);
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
    recordWorkspaceActivity(workspaceId, actor.user_id, "invitation.resent", invitationId);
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
    await this.requireManager(workspaceId, actor.user_id);
    const invitation = await invitationController.findInvitationById(
      invitationId
    );
    if (!invitation || invitation.workspace_id !== workspaceId) {
      throw new AppError(404, "not_found", "Invitation not found");
    }
    await invitationController.revokeInvitation(invitationId);
    recordWorkspaceActivity(workspaceId, actor.user_id, "invitation.revoked", invitationId);
  }
}

export default new WorkspaceController();
