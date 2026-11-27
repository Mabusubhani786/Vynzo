import mongoose from "mongoose";
import User from "../identity/user.model.ts";
import Workspace from "../identity/workspace.model.ts";
import Invitation from "./invitation.model.ts";
import WorkspaceMembership from "./workspace-membership.model.ts";
import { syncWorkspaceMember } from "../member-access/repository.ts";
import type {
  InvitationRecord,
  MembershipRecord,
  WorkspaceRecord,
  WorkspaceRepository,
} from "./types.ts";

interface RawWorkspace {
  workspace_members_ids?: Array<{
    user_id: string;
    role_code: string;
    status: "active" | "removed";
    joined_date: string;
  }>;
  project_ids?: string[];
  workspace_id: string;
  app_name: string;
  name: string;
  description?: string;
  owner_user_id: string;
  status: "active" | "archived";
}

const toWorkspace = (doc: RawWorkspace): WorkspaceRecord => ({
  workspace_id: doc.workspace_id,
  app_name: doc.app_name,
  name: doc.name,
  ...(doc.description ? { description: doc.description } : {}),
  owner_user_id: doc.owner_user_id,
  status: doc.status,
  workspace_members_ids: doc.workspace_members_ids ?? [],
  project_ids: doc.project_ids ?? [],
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

const canonicalUserId = async (
  id: string,
  session: mongoose.ClientSession | undefined,
): Promise<string> => {
  const conditions: Array<Record<string, unknown>> = [{ user_id: id }];
  if (mongoose.Types.ObjectId.isValid(id)) conditions.push({ _id: id });
  let query = User.findOne({ $or: conditions }).select("user_id").lean();
  if (session) query = query.session(session);
  const doc = await query.exec();
  return doc ? String(doc.user_id) : id;
};

const addMembershipInSession = async (
  session: mongoose.ClientSession,
  input: { workspace_id: string; user_id: string; role_code: string },
): Promise<void> => {
  const userId = await canonicalUserId(input.user_id, session);
  await Workspace.updateOne(
    { workspace_id: input.workspace_id, "workspace_members_ids.user_id": userId },
    { $set: { "workspace_members_ids.$.role_code": input.role_code, "workspace_members_ids.$.status": "active" } },
    { session },
  ).exec();
  await Workspace.updateOne(
    { workspace_id: input.workspace_id, "workspace_members_ids.user_id": { $ne: userId } },
    { $push: { workspace_members_ids: { user_id: userId, role_code: input.role_code, status: "active", joined_date: new Date().toISOString() } } },
    { session },
  ).exec();
  await WorkspaceMembership.updateOne(
    { workspace_id: input.workspace_id, user_id: userId },
    { $set: { role_code: input.role_code, status: "active" } },
    { upsert: true, session },
  ).exec();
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

export const mongoWorkspaceRepository: WorkspaceRepository = {
  createWorkspace: async (input) => {
    const doc = await Workspace.create(input);
    return toWorkspace(doc.toObject() as RawWorkspace);
  },
  findWorkspaceById: async (workspace_id) => {
    const doc = await Workspace.findOne({ workspace_id }).lean().exec();
    return doc ? toWorkspace(doc as RawWorkspace) : null;
  },
  listWorkspacesForUser: async (app_name, user_id) => {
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
    return docs.map((doc) => toWorkspace(doc as RawWorkspace));
  },
  updateWorkspace: async (workspace_id, patch) => {
    const doc = await Workspace.findOneAndUpdate(
      { workspace_id },
      { $set: patch },
      { new: true, runValidators: true, lean: true },
    ).exec();
    return doc ? toWorkspace(doc as RawWorkspace) : null;
  },
  listMembers: async (workspace_id) => {
    const docs = await WorkspaceMembership.find({ workspace_id, status: "active" })
      .lean()
      .exec();
    return docs.map(toMembership);
  },
  addMembership: async (input) => {
    const userId = await canonicalUserId(input.user_id, undefined);
    await Workspace.updateOne(
      { workspace_id: input.workspace_id, "workspace_members_ids.user_id": userId },
      { $set: { "workspace_members_ids.$.role_code": input.role_code, "workspace_members_ids.$.status": "active" } },
    ).exec();
    await Workspace.updateOne(
      { workspace_id: input.workspace_id, "workspace_members_ids.user_id": { $ne: userId } },
      { $push: { workspace_members_ids: { user_id: userId, role_code: input.role_code, status: "active", joined_date: new Date().toISOString() } } },
    ).exec();
    await WorkspaceMembership.updateOne(
      { workspace_id: input.workspace_id, user_id: userId },
      { $set: { role_code: input.role_code, status: "active" } },
      { upsert: true },
    ).exec();
    await syncWorkspaceMember({
      workspace_id: input.workspace_id,
      member_id: userId,
      role_code: input.role_code,
    });
  },
  hasActiveMembership: async (workspace_id, user_id) =>
    Boolean(
      await WorkspaceMembership.exists({ workspace_id, user_id, status: "active" }),
    ),
  createInvitation: async (input) => {
    const doc = await Invitation.create(input);
    return toInvitation(doc.toObject() as never);
  },
  findActiveInvitationByEmail: async (workspace_id, email) => {
    const doc = await Invitation.findOne({
      workspace_id,
      email: email.toLowerCase(),
      revoked_at: null,
      accepted_at: null,
    })
      .lean()
      .exec();
    return doc ? toInvitation(doc) : null;
  },
  findInvitationByTokenHash: async (token_hash) => {
    const doc = await Invitation.findOne({ token_hash }).lean().exec();
    return doc ? toInvitation(doc) : null;
  },
  findInvitationById: async (invitation_id) => {
    const doc = await Invitation.findOne({ invitation_id }).lean().exec();
    return doc ? toInvitation(doc) : null;
  },
  revokeInvitation: async (invitation_id) => {
    await Invitation.updateOne(
      { invitation_id, revoked_at: null },
      { $set: { revoked_at: new Date() } },
    ).exec();
  },
  markInvitationAccepted: async (invitation_id) => {
    await Invitation.updateOne(
      { invitation_id },
      { $set: { accepted_at: new Date() } },
    ).exec();
  },
  listInvitations: async (workspace_id) => {
    const docs = await Invitation.find({ workspace_id }).lean().exec();
    return docs.map((doc) => toInvitation(doc as never));
  },
  resendInvitation: async (input) => {
    const doc = await Invitation.findOneAndUpdate(
      { invitation_id: input.invitation_id, accepted_at: null, revoked_at: null },
      { $set: { token_hash: input.token_hash, temp_password_hash: input.temp_password_hash, expires_at: input.expires_at } },
      { new: true, lean: true },
    ).exec();
    return doc ? toInvitation(doc as never) : null;
  },
  acceptInvitationAtomic: (input) =>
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
    }),
  activateInvitationAtomic: (input) =>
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
    }),
};
