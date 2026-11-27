import mongoose, { type Model } from "mongoose";
import type { IProject } from "@/schemas/types/project.types.ts";
import { collectionOptions } from "./collection-options.ts";

export const projectSchema = new mongoose.Schema<IProject>(
  {
    project_id: { type: String, required: true },
    app_name: { type: String, default: "vynzo" },
    workspace_id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    visibility: { type: String, enum: ["private", "workspace"], default: "workspace" },
    start_date: { type: Date },
    target_date: { type: Date },
    owner_user_id: { type: String, required: true },
    team_ids: { type: [String], default: [] },
    primary_board_id: { type: String },
  },
  { ...collectionOptions, collection: "project" },
);

projectSchema.index({ app_name: 1, project_id: 1 }, { unique: true });
projectSchema.index({ workspace_id: 1, status: 1 });

export const Project: Model<IProject> =
  (mongoose.models.Project as Model<IProject>) || mongoose.model<IProject>("Project", projectSchema);
