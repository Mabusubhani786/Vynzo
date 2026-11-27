import mongoose, { type Model } from "mongoose";

export interface IRole {
  app_name: string;
  code: string;
  name: string;
  scope: "workspace" | "project" | "team";
  description?: string;
  is_system: boolean;
  is_active: boolean;
  created_by: string;
  updated_by: string;
  created_date?: Date;
  updated_date?: Date;
}

const roleSchema = new mongoose.Schema<IRole>(
  {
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
  {
    timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
    collection: "role",
    versionKey: false,
  },
);

// shortcut: partial until legacy role_code documents are retired; then index all docs.
roleSchema.index(
  { app_name: 1, code: 1 },
  { unique: true, partialFilterExpression: { code: { $exists: true } } },
);
roleSchema.index({ app_name: 1, scope: 1, is_active: 1 });

const Role: Model<IRole> =
  (mongoose.models.Role as Model<IRole>) || mongoose.model<IRole>("Role", roleSchema);

export default Role;
