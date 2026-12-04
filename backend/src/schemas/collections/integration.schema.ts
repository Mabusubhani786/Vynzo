import mongoose from "mongoose";
import { collectionOptions } from "./collection_options.ts";

const keySchema = new mongoose.Schema({
  key_id: { type: String, required: true, unique: true },
  token_hash: { type: String, required: true, unique: true },
  project_id: { type: String, required: true, index: true },
  created_by: { type: String, required: true },
  name: { type: String, required: true },
}, { ...collectionOptions, collection: "project_api_key" });
export const ProjectKey = mongoose.model("ProjectKey", keySchema);

const webhookSchema = new mongoose.Schema({
  hook_id: { type: String, required: true, unique: true },
  project_id: { type: String, required: true, index: true },
  url: { type: String, required: true },
  secret: { type: String, required: true },
}, { ...collectionOptions, collection: "project_webhook" });
export const ProjectWebhook = mongoose.model("ProjectWebhook", webhookSchema);

const deliverySchema = new mongoose.Schema({
  hook_id: { type: String, required: true },
  event_id: { type: String, required: true },
  payload: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  next_at: { type: Date, required: true, index: true },
  finished_at: Date,
  outcome: { type: String, enum: ["delivered", "failed", "hook_removed"] },
  purge_at: { type: Date, expires: 0 },
}, { ...collectionOptions, collection: "webhook_delivery" });
deliverySchema.index({ hook_id: 1, event_id: 1 }, { unique: true });
export const WebhookDelivery = mongoose.model("WebhookDelivery", deliverySchema);

const outboxSchema = new mongoose.Schema({
  event_id: { type: String, required: true, unique: true },
  project_id: { type: String, required: true },
  workspace_id: { type: String, required: true },
  payload: { type: String, required: true },
  occurred_at: { type: Date, required: true },
  next_at: { type: Date, required: true },
  claim_id: String,
  notice_payload: String,
  notice_next_at: Date,
  notice_claim_id: String,
  finished_at: Date,
  purge_at: { type: Date, expires: 0 },
}, { ...collectionOptions, collection: "project_event_outbox" });
outboxSchema.index({ finished_at: 1, next_at: 1 });
outboxSchema.index({ notice_next_at: 1 }, { sparse: true });
export const ProjectEventOutbox = mongoose.model("ProjectEventOutbox", outboxSchema);

const recurrenceSchema = new mongoose.Schema({
  recurrence_id: { type: String, required: true, unique: true },
  project_id: { type: String, required: true, index: true },
  created_by: { type: String, required: true },
  title: { type: String, required: true },
  team_id: { type: String, required: true },
  column_id: { type: String, required: true },
  interval_days: { type: Number, required: true, min: 1, max: 365, validate: Number.isInteger },
  next_run_at: { type: Date, required: true, index: true },
  lease_until: Date,
  claim_id: String,
  halted_at: Date,
  halt_reason: String,
}, { ...collectionOptions, collection: "task_recurrence" });
export const TaskRecurrence = mongoose.model("TaskRecurrence", recurrenceSchema);
