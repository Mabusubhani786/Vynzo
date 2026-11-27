import mongoose, { type Model } from "mongoose";
import type { ITaskMember } from "@/schemas/types/task-member.types.ts";
import { collectionOptions } from "./collection-options.ts";

export const taskMemberSchema = new mongoose.Schema<ITaskMember>(
  {
    workspace_id: { type: String, required: true },
    project_id: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    task_id: { type: String, required: true },
    task_title: { type: String, required: true },
    relation: { type: String, enum: ["assignee", "reporter"], required: true },
  },
  { ...collectionOptions, collection: "task_member" },
);

taskMemberSchema.index({ member_id: 1, task_id: 1, relation: 1 }, { unique: true });
taskMemberSchema.index({ member_id: 1, project_id: 1 });

export const TaskMember: Model<ITaskMember> =
  (mongoose.models.TaskMember as Model<ITaskMember>) ||
  mongoose.model<ITaskMember>("TaskMember", taskMemberSchema);
