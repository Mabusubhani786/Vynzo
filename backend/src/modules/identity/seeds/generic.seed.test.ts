import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildCollectionUpserts,
  parseCollectionSeed,
  seedCollection,
  type SeedModel,
} from "./generic.seed.ts";

const HASH = "$2b$12$TQJVxcdOOa1GwD91b/oHbeGaBRWxyhozaZy9dNDBtdCHwOogm61Na";

const userSeed = {
  app_name: "other",
  collection: "user",
  key_fields: ["app_name", "email"],
  documents: [
    {
      email: "admin@vynzo.local",
      name: "Seed Admin",
      password: HASH,
      role_codes: ["OWNER"],
      is_active: true,
    },
  ],
};

const roleSeed = {
  app_name: "vynzo",
  collection: "role",
  key_fields: ["app_name", "role_code"],
  documents: [
    {
      role_code: "owner",
      role_name: "Workspace Owner",
      scope: "workspace",
      permissions: ["board.view"],
    },
  ],
};

describe("generic JSON seeder", () => {
  it("applies the app override to the envelope", () => {
    expect(parseCollectionSeed(userSeed, "vynzo").app_name).toBe("vynzo");
  });

  it("rejects unknown envelope keys before any write", () => {
    expect(() => parseCollectionSeed({ ...userSeed, unexpected_key: true })).toThrow();
  });

  it("rejects a document missing a declared key field", () => {
    const seed = {
      ...userSeed,
      documents: [{ name: "Seed Admin", password: HASH }],
    };
    expect(() => parseCollectionSeed(seed)).toThrow();
  });

  it("applies the app override to upsert filters and sets for both collections", () => {
    const userUpserts = buildCollectionUpserts(parseCollectionSeed(userSeed, "other"));
    expect(userUpserts[0]?.filter.app_name).toBe("other");
    expect(userUpserts[0]?.update.$set.app_name).toBe("other");

    const roleUpserts = buildCollectionUpserts(parseCollectionSeed(roleSeed, "other"));
    expect(roleUpserts[0]?.filter.app_name).toBe("other");
    expect(roleUpserts[0]?.update.$set.app_name).toBe("other");
  });

  it("rejects a plaintext password and accepts a bcrypt hash", () => {
    const plain = {
      ...userSeed,
      documents: [{ ...(userSeed.documents[0] as object), password: "plaintext" }],
    };
    expect(() => buildCollectionUpserts(parseCollectionSeed(plain))).toThrow();
    const upserts = buildCollectionUpserts(parseCollectionSeed(userSeed, "vynzo"));
    expect(upserts[0]?.update.$set.password).toBe(HASH);
  });

  it("routes role documents through the role upsert builder", () => {
    const upserts = buildCollectionUpserts(parseCollectionSeed(roleSeed));
    expect(upserts[0]?.filter).toEqual({ app_name: "vynzo", role_code: "OWNER" });
  });

  it("ships one valid user document in user.json", () => {
    const raw = JSON.parse(readFileSync(new URL("./user.json", import.meta.url), "utf8"));
    const seed = parseCollectionSeed(raw);
    expect(seed.collection).toBe("user");
    expect(seed.documents).toHaveLength(1);
    const document = seed.documents[0] as Record<string, unknown>;
    expect(document.role_codes).toContain("OWNER");
    expect(buildCollectionUpserts(seed)).toHaveLength(1);
  });

  it("is idempotent on a repeated run and uses upsert operations", async () => {
    const documents = new Map<string, Record<string, unknown>>();
    const operations: Array<{ upsert: boolean }> = [];
    const model = {
      bulkWrite: async (ops: Array<{
        updateOne: {
          filter: Record<string, string>;
          update: { $set: Record<string, unknown> };
          upsert: boolean;
        };
      }>) => {
        let inserted = 0;
        let updated = 0;
        for (const { updateOne } of ops) {
          operations.push({ upsert: updateOne.upsert });
          const key = Object.values(updateOne.filter).join(":");
          const existing = documents.get(key);
          if (existing) {
            const changed = Object.entries(updateOne.update.$set).some(
              ([field, value]) => JSON.stringify(existing[field]) !== JSON.stringify(value),
            );
            documents.set(key, { ...existing, ...updateOne.update.$set });
            if (changed) updated += 1;
          } else if (updateOne.upsert) {
            documents.set(key, { ...updateOne.update.$set });
            inserted += 1;
          }
        }
        return { upsertedCount: inserted, modifiedCount: updated };
      },
    } as unknown as SeedModel;

    const seed = parseCollectionSeed(userSeed, "vynzo");
    expect(await seedCollection(model, seed)).toEqual({ inserted: 1, updated: 0, total: 1 });
    expect(await seedCollection(model, seed)).toEqual({ inserted: 0, updated: 0, total: 0 });
    expect(operations.every((op) => op.upsert === true)).toBe(true);
  });
});
