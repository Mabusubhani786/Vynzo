import mongoose, { type Model } from "mongoose";
import type { IWorkspaceMember } from "@/schemas/types/workspace-member.types.ts";
import { collectionOptions } from "./collection-options.ts";
import { resolveMembers } from "./user.schema.ts";
import { Workspace } from "./workspace.schema.ts";

export const workspaceMemberSchema = new mongoose.Schema<IWorkspaceMember>(
  {
    workspace_id: { type: String, required: true },
    workspace_name: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    role_code: { type: String, required: true },
  },
  { ...collectionOptions, collection: "workspace_member" },
);

workspaceMemberSchema.index({ member_id: 1, workspace_id: 1 }, { unique: true });
workspaceMemberSchema.index({ workspace_id: 1 });

export const WorkspaceMember: Model<IWorkspaceMember> =
  (mongoose.models.WorkspaceMember as Model<IWorkspaceMember>) ||
  mongoose.model<IWorkspaceMember>("WorkspaceMember", workspaceMemberSchema);

type Session = mongoose.ClientSession | undefined;

const upsert = async <T>(
  model: Model<T>,
  filter: Record<string, unknown>,
  value: Record<string, unknown>,
  session: Session,
): Promise<void> => {
  const options = session ? { upsert: true, session } : { upsert: true };
  await model.updateOne(filter as never, { $set: value } as never, options as never).exec();
};

export const syncWorkspaceMember = async (
  input: { workspace_id: string; member_id: string; role_code: string },
  session: Session = undefined,
): Promise<void> => {
  let workspaceQuery = Workspace.findOne({ workspace_id: input.workspace_id }).select("name").lean();
  if (session) workspaceQuery = workspaceQuery.session(session);
  const workspace = await workspaceQuery.exec();
  if (!workspace) return;
  const member = (await resolveMembers([input.member_id], session)).get(input.member_id);
  if (!member) return;
  await upsert(
    WorkspaceMember,
    { workspace_id: input.workspace_id, member_id: member.id },
    {
      workspace_id: input.workspace_id,
      workspace_name: workspace.name,
      member_id: member.id,
      member_name: member.name,
      role_code: input.role_code,
    },
    session,
  );
};

export const listWorkspacesForMember = (memberId: string) =>
  WorkspaceMember.find({ member_id: memberId }).lean().exec() as Promise<
    Array<Record<string, unknown>>
  >;
