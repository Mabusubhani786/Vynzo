import mongoose, { type Model } from "mongoose";
import type { IRole, RoleRef } from "@/schemas/types/role.types.ts";
import { collectionOptions } from "./collection-options.ts";

export const roleSchema = new mongoose.Schema<IRole>(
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
  { ...collectionOptions, collection: "role" },
);

// shortcut: partial until legacy role_code documents are retired; then index all docs.
roleSchema.index(
  { app_name: 1, code: 1 },
  { unique: true, partialFilterExpression: { code: { $exists: true } } },
);
roleSchema.index({ app_name: 1, scope: 1, is_active: 1 });

export const Role: Model<IRole> =
  (mongoose.models.Role as Model<IRole>) || mongoose.model<IRole>("Role", roleSchema);

const DEFAULT_ROLE_CODE = "EMPLOYEE";

export const resolveRole = async (
  roleId: string | undefined,
  roleCodes: string[] | undefined,
): Promise<{ role_id: string; role_name: string }> => {
  const code = roleCodes?.[0] ?? DEFAULT_ROLE_CODE;
  const byCode = (await Role.findOne({ app_name: "vynzo", code }).lean().exec()) as RoleRef | null;
  if (byCode) return { role_id: String(byCode._id), role_name: byCode.name };
  if (roleId && mongoose.Types.ObjectId.isValid(roleId)) {
    const byId = (await Role.findById(roleId).select("code name").lean().exec()) as RoleRef | null;
    if (byId) return { role_id: String(byId._id), role_name: byId.name };
  }
  return { role_id: "", role_name: code };
};
