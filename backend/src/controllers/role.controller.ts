import mongoose from "mongoose";
import RestController from "@/helper/rest.controller.ts";
import { Role } from "@/schemas/collections/role.schema.ts";
import type { IRole, RoleRef } from "@/schemas/types/role.types.ts";

const DEFAULT_ROLE_CODE = "EMPLOYEE";

class RoleController extends RestController<IRole> {
  protected override readonly model = Role;

  constructor() {
    super({ tableName: "role", schema: "role", lookupID: "code" });
  }

  resolveRole = async (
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
}

export default new RoleController();
