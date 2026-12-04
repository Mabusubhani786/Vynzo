import { model, Schema } from "mongoose";
import { collectionOptions } from "./collection_options.ts";

const savedViewSchema = new Schema({
  view_id: { type: String, required: true, unique: true },
  member_id: { type: String, required: true },
  project_id: { type: String, required: true },
  name: { type: String, required: true },
  filters: { type: Schema.Types.Mixed, required: true },
}, { ...collectionOptions, collection: "saved_view" });

savedViewSchema.index({ member_id: 1, project_id: 1 });

export const SavedView = model("SavedView", savedViewSchema);
