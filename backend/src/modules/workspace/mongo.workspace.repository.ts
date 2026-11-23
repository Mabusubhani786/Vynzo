import mongoose from "mongoose";
import Workspace from "../identity/workspace.model.ts";
import Invitation from "./invitation.model.ts";
import WorkspaceMembership from "./workspace-membership.model.ts";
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
  role_code: string;
  token_hash: string;
  expires_at: Date;
  revoked_at?: Date | null;
  accepted_at?: Date | null;
  invited_by: string;
}): InvitationRecord => ({
  invitation_id: doc.invitation_id,
  workspace_id: doc.workspace_id,
  email: doc.email,
  role_code: doc.role_code,
  token_hash: doc.token_hash,
  expires_at: doc.expires_at,
  revoked_at: doc.revoked_at ?? null,
  accepted_at: doc.accepted_at ?? null,
  invited_by: doc.invited_by,
});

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
    await Workspace.updateOne(
      { workspace_id: input.workspace_id, "workspace_members_ids.user_id": input.user_id },
      { $set: { "workspace_members_ids.$.role_code": input.role_code, "workspace_members_ids.$.status": "active" } },
    ).exec();
    await Workspace.updateOne(
      { workspace_id: input.workspace_id, "workspace_members_ids.user_id": { $ne: input.user_id } },
      { $push: { workspace_members_ids: { user_id: input.user_id, role_code: input.role_code, status: "active", joined_date: new Date().toISOString() } } },
    ).exec();
    await WorkspaceMembership.updateOne(
      { workspace_id: input.workspace_id, user_id: input.user_id },
      { $set: { role_code: input.role_code, status: "active" } },
      { upsert: true },
    ).exec();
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
};
