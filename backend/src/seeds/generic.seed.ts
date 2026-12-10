import { z } from "zod";
const appNameSchema = z
  .string()
  .trim()
  .min(1)
  .regex(/^[A-Za-z0-9_][A-Za-z0-9_-]*$/, "Invalid app name");

const collectionSeedSchema = z.strictObject({
  app_name: appNameSchema.default("vynzo"),
  collection: z.enum(["role", "member", "workspace"]),
  key_fields: z.array(z.string().trim().min(1)).min(1),
  documents: z.array(z.record(z.string(), z.unknown())).min(1),
});

const workspaceFields = z.strictObject({
  workspace_id: z.string().uuid(),
  name: z.string().trim().min(1),
  status: z.enum(["active", "archived"]).default("active"),
});

export const seedWorkspaceDocument = z.union([
  workspaceFields.extend({ owner_email: z.string().trim().email().toLowerCase() }),
  workspaceFields.extend({ owner_member_id: z.string().uuid() }),
]);

export const seedMemberDocument = z.strictObject({
  member_id: z.union([z.string().uuid(), z.literal("")]),
  workspace_id: z.union([z.string().uuid(), z.literal(""), z.null()])
    .default("")
    .transform((value) => value ?? ""),
  role_id: z.union([z.int32().positive(), z.string().regex(/^[0-9a-fA-F]{24}$/)]).optional(),
  role_name: z.string().trim().optional(),
  email: z.string().trim().email().toLowerCase(),
  name: z.string().trim().min(1),
  password: z.string().regex(/^\$2[aby]\$\d{2}\$/, "Password must be a bcrypt hash"),
  role_code: z.string().trim().optional(),
  is_active: z.boolean().default(true),
  created_by: z.string().trim().min(1).default("System"),
  updated_by: z.string().trim().min(1).default("System"),
});

export interface CollectionSeed {
  app_name: string;
  collection: "role" | "member" | "workspace";
  key_fields: string[];
  documents: Record<string, unknown>[];
}

export class MissingSeedKeyError extends Error {
  constructor(readonly field: string) {
    super("Seed document is missing a key field");
  }
}

export const parseCollectionSeed = (
  value: unknown,
  appName?: string,
): CollectionSeed => {
  const parsed = collectionSeedSchema.parse(value);
  const seed: CollectionSeed =
    appName === undefined
      ? parsed
      : { ...parsed, app_name: appNameSchema.parse(appName) };

  for (const document of seed.documents) {
    for (const field of seed.key_fields) {
      if (field === "app_name") continue;
      const fieldValue = document[field];
      if (typeof fieldValue !== "string" || !fieldValue.trim()) {
        throw new MissingSeedKeyError(field);
      }
    }
  }
  return seed;
};
