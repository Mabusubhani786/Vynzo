import mongoose, { type Model, type Schema } from "mongoose";

const opts = {
  timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
  versionKey: false,
};

export interface IProject {
  project_id: string;
  app_name: string;
  workspace_id: string;
  name: string;
  description?: string;
  status: "active" | "archived";
  visibility: "private" | "workspace";
  start_date?: Date;
  target_date?: Date;
  owner_user_id: string;
  team_ids: string[];
  primary_board_id?: string;
}
const projectSchema = new mongoose.Schema<IProject>({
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
}, { ...opts, collection: "project" });
projectSchema.index({ app_name: 1, project_id: 1 }, { unique: true });
projectSchema.index({ workspace_id: 1, status: 1 });
export const Project: Model<IProject> =
  (mongoose.models.Project as Model<IProject>) || mongoose.model<IProject>("Project", projectSchema);

export interface ITeam {
  team_id: string;
  app_name: string;
  workspace_id: string;
  name: string;
  description?: string;
  status: "active" | "archived";
  member_ids: Array<{ user_id: string; role: "TEAM_LEAD" | "TEAM_MEMBER" }>;
}
const teamSchema = new mongoose.Schema<ITeam>({
  team_id: { type: String, required: true },
  app_name: { type: String, default: "vynzo" },
  workspace_id: { type: String, required: true },
  name: { type: String, required: true },
  description: { type: String },
  status: { type: String, enum: ["active", "archived"], default: "active" },
  member_ids: { type: [{ user_id: String, role: String }], default: [] },
}, { ...opts, collection: "team" });
teamSchema.index({ app_name: 1, team_id: 1 }, { unique: true });
teamSchema.index({ workspace_id: 1, status: 1 });
export const Team: Model<ITeam> =
  (mongoose.models.Team as Model<ITeam>) || mongoose.model<ITeam>("Team", teamSchema);

export interface ITask {
  task_id: string;
  app_name: string;
  project_id: string;
  board_id: string;
  column_id: string;
  team_id: string;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high" | "critical";
  assignee_id?: string;
  reporter_id: string;
  due_date?: Date;
  labels: string[];
  position: number;
  version: number;
  status: "active" | "archived";
  deleted_at?: Date;
}
const taskSchema = new mongoose.Schema<ITask>({
  task_id: { type: String, required: true },
  app_name: { type: String, default: "vynzo" },
  project_id: { type: String, required: true },
  board_id: { type: String, required: true },
  column_id: { type: String, required: true },
  team_id: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String },
  priority: { type: String, enum: ["low", "medium", "high", "critical"], default: "medium" },
  assignee_id: { type: String },
  reporter_id: { type: String, required: true },
  due_date: { type: Date },
  labels: { type: [String], default: [] },
  position: { type: Number, default: 0 },
  version: { type: Number, default: 1 },
  status: { type: String, enum: ["active", "archived"], default: "active" },
  deleted_at: { type: Date },
}, { ...opts, collection: "task" });
taskSchema.index({ app_name: 1, task_id: 1 }, { unique: true });
taskSchema.index({ column_id: 1, position: 1 });
taskSchema.index({ project_id: 1, team_id: 1 });
taskSchema.index({ project_id: 1, assignee_id: 1 });
export const Task: Model<ITask> =
  (mongoose.models.Task as Model<ITask>) || mongoose.model<ITask>("Task", taskSchema);

