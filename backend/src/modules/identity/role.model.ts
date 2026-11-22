import mongoose, { type Model } from "mongoose";

export interface IRole {
  app_name: string;
  role_code: string;
  role_name: string;
  scope: "workspace" | "project" | "team";
  description?: string;
  permissions: string[];
  is_system: boolean;
  is_active: boolean;
  created_date?: Date;
  updated_date?: Date;
}

const roleSchema = new mongoose.Schema<IRole>(
  {
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    role_code: { type: String, required: true, trim: true, uppercase: true },
    role_name: { type: String, required: true, trim: true },
    scope: { type: String, required: true, enum: ["workspace", "project", "team"] },
    description: { type: String, trim: true },
    permissions: { type: [String], default: [] },
    is_system: { type: Boolean, default: true },
    is_active: { type: Boolean, default: true },
  },
  {
    timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
    collection: "role",
  },
);

roleSchema.index({ app_name: 1, role_code: 1 }, { unique: true });
roleSchema.index({ app_name: 1, scope: 1, is_active: 1 });

const Role: Model<IRole> =
  (mongoose.models.Role as Model<IRole>) || mongoose.model<IRole>("Role", roleSchema);

export default Role;
