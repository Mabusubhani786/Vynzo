import mongoose from "mongoose";
import { collectionOptions } from "./collection_options.ts";

const commentSchema = new mongoose.Schema({
  comment_id: { type: String, required: true, unique: true },
  task_id: { type: String, required: true },
  project_id: { type: String, required: true },
  author_id: { type: String, required: true },
  author_name: { type: String, required: true },
  content: { type: String, required: true },
}, { ...collectionOptions, collection: "task_comment" });
commentSchema.index({ task_id: 1, created_date: -1 });
export const TaskComment = mongoose.model("TaskComment", commentSchema);

const activitySchema = new mongoose.Schema({
  event_id: { type: String, required: true, unique: true },
  project_id: { type: String },
  workspace_id: { type: String },
  type: { type: String, required: true },
  actor_id: { type: String, required: true },
  resource_id: { type: String, required: true },
  occurred_at: { type: Date, required: true },
}, { ...collectionOptions, collection: "project_activity" });
activitySchema.index({ project_id: 1, _id: -1 });
activitySchema.index({ workspace_id: 1, _id: -1 });
export const ProjectActivity = mongoose.model("ProjectActivity", activitySchema);

const notificationSchema = new mongoose.Schema({
  notification_id: { type: String, required: true, unique: true },
  event_id: { type: String, required: true },
  member_id: { type: String, required: true },
  kind: { type: String, enum: ["task", "workspace_invitation", "team_invitation"], default: "task", required: true },
  project_id: { type: String, required(this: { kind?: string }) { return this.kind !== "workspace_invitation"; } },
  workspace_id: { type: String, required: true },
  task_id: { type: String, required(this: { kind?: string }) { return !this.kind || this.kind === "task"; } },
  invitation_id: { type: String, required(this: { kind?: string }) { return this.kind === "workspace_invitation" || this.kind === "team_invitation"; } },
  title: { type: String, required: true },
  read_at: { type: Date, default: null },
  created_date: Date,
  updated_date: Date,
}, { ...collectionOptions, collection: "member_notification" });
notificationSchema.index({ member_id: 1, event_id: 1 }, { unique: true });
notificationSchema.index({ member_id: 1, created_date: -1 });
notificationSchema.index({ member_id: 1, _id: -1 });
export const MemberNotification = mongoose.model("MemberNotification", notificationSchema);
