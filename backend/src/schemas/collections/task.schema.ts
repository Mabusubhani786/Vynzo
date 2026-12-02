import mongoose, { type Model } from "mongoose";
import type { ITask } from "@/schemas/types/task.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const taskSchema = new mongoose.Schema<ITask>(
  {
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
    parent_task_id: { type: String },
    start_date: { type: Date },
    due_date: { type: Date },
    labels: { type: [String], default: [] },
    position: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    deleted_at: { type: Date },
  },
  { ...collectionOptions, collection: "task" },
);

taskSchema.index({ app_name: 1, task_id: 1 }, { unique: true });
taskSchema.index({ column_id: 1, position: 1 });
taskSchema.index({ project_id: 1, team_id: 1 });
taskSchema.index({ project_id: 1, assignee_id: 1 });

export const Task: Model<ITask> =
  (mongoose.models.Task as Model<ITask>) || mongoose.model<ITask>("Task", taskSchema);
