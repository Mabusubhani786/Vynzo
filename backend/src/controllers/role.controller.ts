import RestController from "@/helper/rest.controller.ts";
import { Role } from "@/schemas/collections/role.schema.ts";
import type { IRole } from "@/schemas/types/role.types.ts";

class RoleController extends RestController<IRole> {
  protected override readonly model = Role;

  constructor() {
    super({ tableName: "role", schema: "role", lookupID: "code" });
  }
}

export default new RoleController();
