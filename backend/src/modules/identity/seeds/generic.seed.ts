import { z } from "zod";
import {
  buildRoleUpserts,
  parseSeedFile,
  seedRoleSchema,
  type SeedCounts,
} from "./roles.seed.ts";

const appNameSchema = z
  .string()
  .trim()
  .min(1)
  .regex(/^[A-Za-z0-9_][A-Za-z0-9_-]*$/, "Invalid app name");

const collectionSeedSchema = z.strictObject({
  app_name: appNameSchema.default("vynzo"),
  collection: z.enum(["role", "user"]),
  key_fields: z.array(z.string().trim().min(1)).min(1),
  documents: z.array(z.record(z.string(), z.unknown())).min(1),
});

const seedUserDocument = z.strictObject({
  email: z.string().trim().email(),
  name: z.string().trim().min(1),
  password: z.string().regex(/^\$2[aby]\$\d{2}\$/, "Password must be a bcrypt hash"),
  role_codes: z.array(z.string().trim().min(1)).default(["MEMBER"]),
  is_active: z.boolean().default(true),
});

export interface CollectionSeed {
  app_name: string;
  collection: "role" | "user";
  key_fields: string[];
  documents: Record<string, unknown>[];
}

export interface CollectionUpsert {
  filter: Record<string, unknown>;
  update: { $set: Record<string, unknown> };
}

export interface SeedModel {
  bulkWrite(
    operations: unknown[],
  ): Promise<{ upsertedCount?: number; modifiedCount?: number }>;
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
        throw new Error(`Missing key field: ${field}`);
      }
    }
  }
  return seed;
};

export const buildCollectionUpserts = (seed: CollectionSeed): CollectionUpsert[] => {
  if (seed.collection === "role") {
    const legacy = parseSeedFile({ app_name: seed.app_name, roles: seed.documents });
    return buildRoleUpserts(legacy).map((upsert) => ({
      filter: upsert.filter as Record<string, unknown>,
      update: upsert.update as { $set: Record<string, unknown> },
    }));
  }

  return seed.documents.map((document) => {
    const user = seedUserDocument.parse(document);
    const filter = Object.fromEntries(
      seed.key_fields.map((field) => [
        field,
        field === "app_name" ? seed.app_name : document[field],
      ]),
    );
    return { filter, update: { $set: { app_name: seed.app_name, ...user } } };
  });
};

export const seedCollection = async (
  model: SeedModel,
  seed: CollectionSeed,
): Promise<SeedCounts> => {
  const upserts = buildCollectionUpserts(seed);
  const result = await model.bulkWrite(
    upserts.map(({ filter, update }) => ({ updateOne: { filter, update, upsert: true } })),
  );
  const inserted = result.upsertedCount ?? 0;
  const updated = result.modifiedCount ?? 0;
  return { inserted, updated, total: inserted + updated };
};
