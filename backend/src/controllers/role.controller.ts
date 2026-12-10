import { getPrisma } from "@/infrastructure/db/prisma.ts";

const DEFAULT_ROLE_CODE = "EMPLOYEE";

class RoleController {
  resolveRole = async (
    roleId: string | undefined,
    roleCodes: string[] | undefined,
  ): Promise<{ role_id: string; role_name: string }> => {
    const code = roleCodes?.[0] ?? DEFAULT_ROLE_CODE;
    const prisma = getPrisma();
    const select = { id: true, name: true } as const;
    const byCode = await prisma.role.findFirst({ where: { app_name: "vynzo", code }, select });
    if (byCode) return { role_id: byCode.id, role_name: byCode.name };
    if (roleId && /^[0-9a-f]{24}$/i.test(roleId)) {
      const byId = await prisma.role.findUnique({ where: { id: roleId }, select });
      if (byId) return { role_id: byId.id, role_name: byId.name };
    }
    return { role_id: "", role_name: code };
  };
}

export default new RoleController();
