import mongoose, { type Model } from "mongoose";
import type { IProjectMembership } from "@/schemas/types/project_membership.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const projectMembershipSchema = new mongoose.Schema<IProjectMembership>(
  {
    app_name: { type: String, required: true, default: "vynzo" },
    workspace_id: { type: String, required: true },
    workspace_name: { type: String, required: true },
    project_id: { type: String, required: true },
    project_name: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    role_code: { type: String, required: true },
    status: { type: String, enum: ["active", "removed"], default: "active" },
    explicit_access: { type: Boolean, default: false },
  },
  { ...collectionOptions, collection: "project_membership" },
);

projectMembershipSchema.index(
  { app_name: 1, workspace_id: 1, project_id: 1, member_id: 1 },
  { unique: true },
);
projectMembershipSchema.index({ project_id: 1, status: 1 });
projectMembershipSchema.index({ member_id: 1, workspace_id: 1 });

export const ProjectMembership: Model<IProjectMembership> =
  (mongoose.models.ProjectMembership as Model<IProjectMembership>) ||
  mongoose.model<IProjectMembership>("ProjectMembership", projectMembershipSchema);
