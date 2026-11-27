import mongoose, { type Model } from "mongoose";
import type { ITask, TaskRecord } from "@/schemas/types/task.types.ts";
import { collectionOptions } from "./collection-options.ts";
import { syncTaskMembers } from "./task-member.schema.ts";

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

const task = (doc: Record<string, unknown>): TaskRecord => doc as unknown as TaskRecord;

export const createTask = async (
  input: Omit<TaskRecord, "version" | "status" | "position" | "labels"> &
    Partial<Pick<TaskRecord, "position" | "labels">>,
): Promise<TaskRecord> => {
  const doc = await Task.create({
    ...input,
    labels: input.labels ?? [],
    position: input.position ?? 0,
    version: 1,
    status: "active",
  });
  await syncTaskMembers({
    project_id: input.project_id,
    task_id: input.task_id,
    task_title: input.title,
    ...(input.assignee_id ? { assignee_id: input.assignee_id } : {}),
    reporter_id: input.reporter_id,
  });
  return task(doc.toObject() as Record<string, unknown>);
};

export const findTask = async (task_id: string): Promise<TaskRecord | null> => {
  const doc = await Task.findOne({ task_id }).lean().exec();
  return doc ? task(doc as Record<string, unknown>) : null;
};

export const listTasks = async (project_id: string): Promise<TaskRecord[]> => {
  const docs = await Task.find({ project_id, deleted_at: null }).lean().exec();
  return docs.map((doc) => task(doc as Record<string, unknown>));
};

export const updateTask = async (
  task_id: string,
  patch: Partial<Omit<TaskRecord, "task_id" | "app_name">>,
): Promise<TaskRecord | null> => {
  const doc = await Task.findOneAndUpdate({ task_id }, { $set: patch }, { new: true, lean: true }).exec();
  if (!doc) return null;
  await syncTaskMembers({
    project_id: doc.project_id,
    task_id: doc.task_id,
    task_title: doc.title,
    ...(doc.assignee_id ? { assignee_id: doc.assignee_id } : {}),
    reporter_id: doc.reporter_id,
  });
  return task(doc as Record<string, unknown>);
};

export const deleteTask = async (task_id: string): Promise<void> => {
  await Task.updateOne({ task_id }, { $set: { deleted_at: new Date(), status: "archived" } }).exec();
};
