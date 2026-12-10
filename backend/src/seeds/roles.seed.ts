import type { Prisma } from "@prisma/client";
import { z } from "zod";

export const seedRoleSchema = z.strictObject({
  id: z.int32().positive(),
  code: z.string().trim().min(2).max(50).transform((code) => code.toUpperCase()),
  name: z.string().trim().min(1).max(100),
  scope: z.enum(["workspace", "project", "team"]),
  description: z.string().trim().max(500).optional(),
  is_system: z.boolean().default(true),
});

const appNameSchema = z
  .string()
  .trim()
  .min(1)
  .regex(/^[A-Za-z0-9_][A-Za-z0-9_-]*$/, "Invalid app name");

const seedFileSchema = z.strictObject({
  app_name: appNameSchema.default("vynzo"),
  roles: z.array(seedRoleSchema).min(1).refine(
    (roles) => new Set(roles.map(({ id }) => id)).size === roles.length,
    "Role IDs must be unique",
  ),
});

export type SeedRoleInput = z.infer<typeof seedRoleSchema>;
export type SeedFile = z.infer<typeof seedFileSchema>;

export const parseSeedFile = (value: unknown, appName?: string): SeedFile => {
  const parsed = seedFileSchema.parse(value);
  return appName === undefined
    ? parsed
    : { ...parsed, app_name: appNameSchema.parse(appName) };
};

export async function seedRoles(tx: Prisma.TransactionClient, seed: SeedFile) {
  let inserted = 0;
  let updated = 0;
  for (const { id: role_number, code, name, scope, description, is_system } of seed.roles) {
    const where = { app_name: seed.app_name, code };
    const data = { ...where, role_number, name, scope, is_system, is_active: true,
      ...(description && { description }),
    };
    const existing = await tx.role.findFirst({ where });
    if (!existing) {
      await tx.role.create({ data });
      inserted++;
    } else if (existing.role_number !== role_number || existing.name !== name || existing.scope !== scope
        || existing.is_system !== is_system || !existing.is_active || (description && existing.description !== description)) {
      await tx.role.update({ where: { id: existing.id }, data });
      updated++;
    }
  }
  return { inserted, updated, total: inserted + updated };
}
