import mongoose, { type Model } from "mongoose";
import type { IRole } from "@/schemas/types/role.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const roleSchema = new mongoose.Schema<IRole>(
  {
    id: { type: Number, min: 1, max: 2_147_483_647, validate: Number.isInteger },
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    scope: { type: String, required: true, enum: ["workspace", "project", "team"] },
    description: { type: String, trim: true },
    is_system: { type: Boolean, default: true },
    is_active: { type: Boolean, default: true },
    created_by: { type: String, trim: true, default: "System" },
    updated_by: { type: String, trim: true, default: "System" },
  },
  { ...collectionOptions, collection: "role", id: false },
);

// shortcut: partial until legacy role_code documents are retired; then index all docs.
roleSchema.index(
  { app_name: 1, code: 1 },
  { unique: true, partialFilterExpression: { code: { $exists: true } } },
);
roleSchema.index({ app_name: 1, scope: 1, is_active: 1 });
roleSchema.index(
  { app_name: 1, id: 1 },
  { unique: true, partialFilterExpression: { id: { $type: "number" } } },
);

export const Role: Model<IRole> =
  (mongoose.models.Role as Model<IRole>) || mongoose.model<IRole>("Role", roleSchema);
