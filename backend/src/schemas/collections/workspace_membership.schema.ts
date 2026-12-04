import mongoose, { type Model } from "mongoose";
import type { IWorkspaceMembership } from "@/schemas/types/workspace_membership.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const workspaceMembershipSchema = new mongoose.Schema<IWorkspaceMembership>(
  {
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    workspace_id: { type: String, required: true, trim: true },
    member_id: { type: String, required: true, trim: true },
    role_code: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "removed"], default: "active" },
  },
  { ...collectionOptions, collection: "workspace_membership" },
);

workspaceMembershipSchema.index({ app_name: 1, workspace_id: 1, member_id: 1 }, { unique: true });
workspaceMembershipSchema.index({ workspace_id: 1, status: 1 });

export const WorkspaceMembership: Model<IWorkspaceMembership> =
  (mongoose.models.WorkspaceMembership as Model<IWorkspaceMembership>) ||
  mongoose.model<IWorkspaceMembership>("WorkspaceMembership", workspaceMembershipSchema);
