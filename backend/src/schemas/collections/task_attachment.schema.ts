import { model, Schema } from "mongoose";
import { collectionOptions } from "./collection_options.ts";

const taskAttachmentSchema = new Schema({
  attachment_id: { type: String, required: true, unique: true },
  task_id: { type: String, required: true, index: true },
  uploader_id: { type: String, required: true },
  name: { type: String, required: true },
  content_type: { type: String, required: true },
  size: { type: Number, required: true },
  bytes: { type: Buffer, required: true, select: false },
}, { ...collectionOptions, collection: "task_attachment" });

export const TaskAttachment = model("TaskAttachment", taskAttachmentSchema);
