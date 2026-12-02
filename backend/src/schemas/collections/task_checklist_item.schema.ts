import { model, Schema } from "mongoose";
import { collectionOptions } from "./collection_options.ts";

const taskChecklistItemSchema = new Schema({
  item_id: { type: String, required: true, unique: true },
  task_id: { type: String, required: true, index: true },
  title: { type: String, required: true },
  done: { type: Boolean, required: true, default: false },
}, { ...collectionOptions, collection: "task_checklist_item" });

export const TaskChecklistItem = model("TaskChecklistItem", taskChecklistItemSchema);
