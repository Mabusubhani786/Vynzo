import type { Model } from "mongoose";
import { z } from "zod";
import type { IRole } from "../role.model.ts";

export const seedRoleSchema = z.strictObject({
  _id: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  role_code: z.string().trim().min(2).max(50).transform((code) => code.toUpperCase()),
  role_name: z.string().trim().min(1).max(100),
  scope: z.enum(["workspace", "project", "team"]),
  description: z.string().trim().max(500).optional(),
  permissions: z.array(z.string().trim().min(1)).default([]),
  is_system: z.boolean().default(true),
});

const appNameSchema = z
  .string()
  .trim()
  .min(1)
  .regex(/^[A-Za-z0-9_][A-Za-z0-9_-]*$/, "Invalid app name");

const seedFileSchema = z.strictObject({
  app_name: appNameSchema.default("vynzo"),
  roles: z.array(seedRoleSchema).min(1),
});

export type SeedRoleInput = z.infer<typeof seedRoleSchema>;
export type SeedFile = z.infer<typeof seedFileSchema>;

export interface RoleUpsert {
  filter: { app_name: string; role_code: string };
  update: { $set: Omit<IRole, "created_date" | "updated_date"> };
}

export const parseSeedFile = (value: unknown, appName?: string): SeedFile => {
  const parsed = seedFileSchema.parse(value);
  return appName === undefined
    ? parsed
    : { ...parsed, app_name: appNameSchema.parse(appName) };
};

export const buildRoleUpserts = (seed: SeedFile): RoleUpsert[] =>
  seed.roles.map((role) => ({
    filter: { app_name: seed.app_name, role_code: role.role_code },
    update: {
      $set: {
        app_name: seed.app_name,
        role_code: role.role_code,
        role_name: role.role_name,
        scope: role.scope,
        ...(role.description ? { description: role.description } : {}),
        permissions: role.permissions,
        is_system: role.is_system,
        is_active: true,
      },
    },
  }));

export type SeedCounts = { inserted: number; updated: number; total: number };

export const seedRoles = async (
  model: Model<IRole>,
  seed: SeedFile,
): Promise<SeedCounts> => {
  const upserts = buildRoleUpserts(seed);
  const result = await model.bulkWrite(
    upserts.map(({ filter, update }) => ({ updateOne: { filter, update, upsert: true } })),
  );
  const inserted = result.upsertedCount ?? 0;
  const updated = result.modifiedCount ?? 0;
  return { inserted, updated, total: inserted + updated };
};
