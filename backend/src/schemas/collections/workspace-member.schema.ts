import mongoose, { type Model } from "mongoose";
import type { IWorkspaceMember } from "@/schemas/types/workspace-member.types.ts";
import { collectionOptions } from "./collection-options.ts";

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
