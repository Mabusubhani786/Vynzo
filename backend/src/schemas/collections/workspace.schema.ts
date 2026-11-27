import mongoose, { type Model } from "mongoose";
import type { InvitationRecord } from "@/schemas/types/invitation.types.ts";
import type { IWorkspace, WorkspaceRecord } from "@/schemas/types/workspace.types.ts";
import type { MembershipRecord } from "@/schemas/types/workspace-membership.types.ts";
import { collectionOptions } from "./collection-options.ts";
import { Invitation } from "./invitation.schema.ts";
import { canonicalUserId, User } from "./user.schema.ts";
import { WorkspaceMembership } from "./workspace-membership.schema.ts";
import { syncWorkspaceMember } from "./workspace-member.schema.ts";

export const workspaceSchema = new mongoose.Schema<IWorkspace>(
  {
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    workspace_id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    owner_user_id: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    description: { type: String, trim: true },
    total_projects: { type: Number, default: 0 },
    total_members: { type: Number, default: 0 },
    created_by: { type: String, trim: true, default: "System" },
    updated_by: { type: String, trim: true, default: "System" },
  },
  { ...collectionOptions, collection: "workspace" },
);

workspaceSchema.index({ app_name: 1, workspace_id: 1 }, { unique: true });
workspaceSchema.index({ app_name: 1, owner_user_id: 1 });

export const Workspace: Model<IWorkspace> =
  (mongoose.models.IdentityWorkspace as Model<IWorkspace>) ||
  mongoose.model<IWorkspace>("IdentityWorkspace", workspaceSchema);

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

const toWorkspace = (doc: RawWorkspace): WorkspaceRecord => ({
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
});

const toMembership = (doc: {
  workspace_id: string;
  user_id: string;
  role_code: string;
  status: "active" | "removed";
}): MembershipRecord => ({
  workspace_id: doc.workspace_id,
  user_id: doc.user_id,
  role_code: doc.role_code,
  status: doc.status,
});

const toInvitation = (doc: {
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
}): InvitationRecord => ({
  invitation_id: doc.invitation_id,
  workspace_id: doc.workspace_id,
  email: doc.email,
  first_name: doc.first_name,
  last_name: doc.last_name,
  role_code: doc.role_code,
  token_hash: doc.token_hash,
  temp_password_hash: doc.temp_password_hash,
  invited_by_name: doc.invited_by_name,
  expires_at: doc.expires_at,
  revoked_at: doc.revoked_at ?? null,
  accepted_at: doc.accepted_at ?? null,
  invited_by: doc.invited_by,
  ...(doc.created_date ? { created_date: doc.created_date } : {}),
});

const addMembershipInSession = async (
  session: mongoose.ClientSession,
  input: { workspace_id: string; user_id: string; role_code: string },
): Promise<void> => {
  const userId = await canonicalUserId(input.user_id, session);
  const membership = await WorkspaceMembership.updateOne(
    { workspace_id: input.workspace_id, user_id: userId },
    { $set: { role_code: input.role_code, status: "active" } },
    { upsert: true, session },
  ).exec();
  if (membership.upsertedCount > 0) {
    await Workspace.updateOne(
      { workspace_id: input.workspace_id },
      { $inc: { total_members: 1 } },
      { session },
    ).exec();
  }
  await syncWorkspaceMember(
    {
      workspace_id: input.workspace_id,
      member_id: userId,
      role_code: input.role_code,
    },
    session,
  );
};

const withInvitationTransaction = async (
  work: (session: mongoose.ClientSession) => Promise<boolean>,
): Promise<boolean> => {
  const session = await mongoose.startSession();
  try {
    let result = false;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

export const createWorkspace = async (input: {
  workspace_id: string;
  app_name: string;
  name: string;
  owner_user_id: string;
}): Promise<WorkspaceRecord> => {
  const doc = await Workspace.create(input);
  return toWorkspace(doc.toObject() as RawWorkspace);
};

export const findWorkspaceById = async (
  workspace_id: string,
  _app_name: string,
): Promise<WorkspaceRecord | null> => {
  const doc = await Workspace.findOne({ workspace_id }).lean().exec();
  return doc ? toWorkspace(doc as RawWorkspace) : null;
};

export const listWorkspacesForUser = async (
  app_name: string,
  user_id: string,
): Promise<WorkspaceRecord[]> => {
  const memberOf = await WorkspaceMembership.find({ app_name, user_id, status: "active" })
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
  return docs.map((doc) => toWorkspace(doc as RawWorkspace));
};

export const updateWorkspace = async (
  workspace_id: string,
  patch: { name?: string; description?: string },
): Promise<WorkspaceRecord | null> => {
  const doc = await Workspace.findOneAndUpdate(
    { workspace_id },
    { $set: patch },
    { new: true, runValidators: true, lean: true },
  ).exec();
  return doc ? toWorkspace(doc as RawWorkspace) : null;
};

export const listMembers = async (workspace_id: string): Promise<MembershipRecord[]> => {
  const docs = await WorkspaceMembership.find({ workspace_id, status: "active" }).lean().exec();
  return docs.map(toMembership);
};

export const addMembership = async (input: {
  workspace_id: string;
  user_id: string;
  role_code: string;
}): Promise<void> => {
  const userId = await canonicalUserId(input.user_id, undefined);
  const membership = await WorkspaceMembership.updateOne(
    { workspace_id: input.workspace_id, user_id: userId },
    { $set: { role_code: input.role_code, status: "active" } },
    { upsert: true },
  ).exec();
  if (membership.upsertedCount > 0) {
    await Workspace.updateOne(
      { workspace_id: input.workspace_id },
      { $inc: { total_members: 1 } },
    ).exec();
  }
  await syncWorkspaceMember({
    workspace_id: input.workspace_id,
    member_id: userId,
    role_code: input.role_code,
  });
};

export const hasActiveMembership = async (
  workspace_id: string,
  user_id: string,
): Promise<boolean> =>
  Boolean(await WorkspaceMembership.exists({ workspace_id, user_id, status: "active" }));

export const createInvitation = async (input: {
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
}): Promise<InvitationRecord> => {
  const doc = await Invitation.create(input);
  return toInvitation(doc.toObject() as never);
};

export const findActiveInvitationByEmail = async (
  workspace_id: string,
  email: string,
): Promise<InvitationRecord | null> => {
  const doc = await Invitation.findOne({
    workspace_id,
    email: email.toLowerCase(),
    revoked_at: null,
    accepted_at: null,
  })
    .lean()
    .exec();
  return doc ? toInvitation(doc) : null;
};

export const findInvitationByTokenHash = async (
  token_hash: string,
): Promise<InvitationRecord | null> => {
  const doc = await Invitation.findOne({ token_hash }).lean().exec();
  return doc ? toInvitation(doc) : null;
};

export const findInvitationById = async (
  invitation_id: string,
): Promise<InvitationRecord | null> => {
  const doc = await Invitation.findOne({ invitation_id }).lean().exec();
  return doc ? toInvitation(doc) : null;
};

export const revokeInvitation = async (invitation_id: string): Promise<void> => {
  await Invitation.updateOne(
    { invitation_id, revoked_at: null },
    { $set: { revoked_at: new Date() } },
  ).exec();
};

export const markInvitationAccepted = async (invitation_id: string): Promise<void> => {
  await Invitation.updateOne(
    { invitation_id },
    { $set: { accepted_at: new Date() } },
  ).exec();
};

export const listInvitations = async (workspace_id: string): Promise<InvitationRecord[]> => {
  const docs = await Invitation.find({ workspace_id }).lean().exec();
  return docs.map((doc) => toInvitation(doc as never));
};

export const resendInvitation = async (input: {
  invitation_id: string;
  token_hash: string;
  temp_password_hash: string;
  expires_at: Date;
}): Promise<InvitationRecord | null> => {
  const doc = await Invitation.findOneAndUpdate(
    { invitation_id: input.invitation_id, accepted_at: null, revoked_at: null },
    { $set: { token_hash: input.token_hash, temp_password_hash: input.temp_password_hash, expires_at: input.expires_at } },
    { new: true, lean: true },
  ).exec();
  return doc ? toInvitation(doc as never) : null;
};

export const acceptInvitationAtomic = (input: {
  invitation_id: string;
  workspace_id: string;
  user_id: string;
  role_code: string;
}): Promise<boolean> =>
  withInvitationTransaction(async (session) => {
    const accepted = await Invitation.updateOne(
      {
        invitation_id: input.invitation_id,
        accepted_at: null,
        revoked_at: null,
        expires_at: { $gt: new Date() },
      },
      { $set: { accepted_at: new Date() } },
      { session },
    ).exec();
    if (accepted.matchedCount !== 1) return false;
    await addMembershipInSession(session, input);
    return true;
  });

export const activateInvitationAtomic = (input: {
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
}): Promise<boolean> =>
  withInvitationTransaction(async (session) => {
    await User.create(
      [
        {
          _id: new mongoose.Types.ObjectId(input.user_id),
          app_name: "vynzo",
          user_id: input.user_id_value,
          workspace_id: input.workspace_id,
          role_code: input.role_code,
          role_id: input.role_id,
          role_name: input.role_name,
          name: `${input.first_name} ${input.last_name}`.trim(),
          first_name: input.first_name,
          last_name: input.last_name,
          email: input.email,
          user_name: input.email,
          password: input.passwordHash,
          is_active: true,
          created_by: "Invitation",
          updated_by: "Invitation",
        },
      ],
      { session },
    );
    const accepted = await Invitation.updateOne(
      {
        invitation_id: input.invitation_id,
        accepted_at: null,
        revoked_at: null,
        expires_at: { $gt: new Date() },
      },
      { $set: { accepted_at: new Date() } },
      { session },
    ).exec();
    if (accepted.matchedCount !== 1) throw new Error("Invitation no longer usable");
    await addMembershipInSession(session, input);
    return true;
  });
