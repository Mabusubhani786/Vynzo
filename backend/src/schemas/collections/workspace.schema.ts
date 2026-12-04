import mongoose, { type Model } from "mongoose";
import type { IWorkspace } from "@/schemas/types/workspace.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const workspaceSchema = new mongoose.Schema<IWorkspace>(
  {
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    workspace_id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    owner_member_id: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    description: { type: String, trim: true },
    image_data: { type: String, select: false },
    total_projects: { type: Number, default: 0 },
    total_members: { type: Number, default: 0 },
    created_by: { type: String, trim: true, default: "System" },
    updated_by: { type: String, trim: true, default: "System" },
  },
  { ...collectionOptions, collection: "workspace" },
);

workspaceSchema.index({ app_name: 1, workspace_id: 1 }, { unique: true });
workspaceSchema.index({ app_name: 1, owner_member_id: 1 });

export const Workspace: Model<IWorkspace> =
  (mongoose.models.IdentityWorkspace as Model<IWorkspace>) ||
  mongoose.model<IWorkspace>("IdentityWorkspace", workspaceSchema);
