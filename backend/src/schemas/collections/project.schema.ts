import mongoose, { type Model } from "mongoose";
import {
  projectPermissions,
  type IProject,
  type ProjectBoard,
  type ProjectColumn,
  type ProjectRole,
} from "@/schemas/types/project.types.ts";
import { collectionOptions } from "./collection_options.ts";

const columnSchema = new mongoose.Schema<ProjectColumn>(
  {
    column_id: { type: String, required: true },
    name: { type: String, required: true },
    position: { type: Number, required: true },
    is_done: { type: Boolean, default: false },
  },
  { _id: false },
);

const boardSchema = new mongoose.Schema<ProjectBoard>(
  {
    board_id: { type: String, required: true },
    name: { type: String, required: true },
    columns: { type: [columnSchema], default: [] },
    archived: { type: Boolean, default: false },
  },
  { _id: false },
);

const customRoleSchema = new mongoose.Schema<ProjectRole>(
  {
    role_id: { type: String, required: true },
    name: { type: String, required: true },
    permissions: [{ type: String, enum: projectPermissions }],
  },
  { _id: false },
);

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
    owner_member_id: { type: String, required: true },
    team_ids: { type: [String], default: [] },
    primary_board_id: { type: String },
    primary_columns: { type: [columnSchema], default: undefined },
    additional_boards: { type: [boardSchema], default: undefined },
    custom_roles: { type: [customRoleSchema], default: undefined },
    board_revision: { type: Number, default: 0 },
  },
  { ...collectionOptions, collection: "project" },
);

projectSchema.index({ app_name: 1, project_id: 1 }, { unique: true });
projectSchema.index({ workspace_id: 1, status: 1 });
projectSchema.index({ "primary_columns.column_id": 1, status: 1 });
projectSchema.index({ "additional_boards.columns.column_id": 1, status: 1 });

export const Project: Model<IProject> =
  (mongoose.models.Project as Model<IProject>) || mongoose.model<IProject>("Project", projectSchema);
