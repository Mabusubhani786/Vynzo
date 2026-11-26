import { readFileSync } from "node:fs";
import type { Model } from "mongoose";
import { describe, expect, it, vi } from "vitest";
import type { IRole } from "../role.model.ts";
import { buildRoleUpserts, parseSeedFile, seedRoles } from "./roles.seed.ts";

const sample = {
  app_name: "other",
  roles: [
    {
      code: "owner",
      name: "Owner",
      scope: "workspace",
    },
  ],
};

describe("role seed", () => {
  it("uppercases role codes and applies the app override", () => {
    const seed = parseSeedFile(sample, "vynzo");
    expect(seed.app_name).toBe("vynzo");
    expect(seed.roles[0]?.code).toBe("OWNER");
  });

  it("rejects unknown keys before any write", () => {
    expect(() => parseSeedFile({ ...sample, unexpected_key: true })).toThrow();
  });

  it("rejects a flag-like app name instead of writing to a bogus namespace", () => {
    expect(() => parseSeedFile(sample, "--file")).toThrow();
  });

  it("builds app-scoped upserts with system defaults", () => {
    const upserts = buildRoleUpserts(parseSeedFile(sample, "vynzo"));
    expect(upserts[0]?.filter).toEqual({ app_name: "vynzo", code: "OWNER" });
    expect(upserts[0]?.update.$set.is_system).toBe(true);
    expect(upserts[0]?.update.$set.name).toBe("Owner");
  });

  it("ships the five PRD roles with no permissions in the checked-in JSON", () => {
    const raw = JSON.parse(readFileSync(new URL("./roles.json", import.meta.url), "utf8"));
    const seed = parseSeedFile(raw);
    expect(seed.roles.map((role) => role.code)).toEqual([
      "OWNER",
      "ADMIN",
      "PROJECT_MANAGER",
      "TEAM_LEAD",
      "EMPLOYEE",
    ]);
    expect(seed.roles.map((role) => role.name)).toEqual([
      "Owner",
      "Admin",
      "Project Manager",
      "Team Lead",
      "Employee",
    ]);
    expect(seed.roles.every((role) => !("permissions" in role))).toBe(true);
  });

  it("is idempotent on re-run and keeps apps isolated", async () => {
    const documents = new Map<string, Record<string, unknown>>();
    const calls: Array<{
      filter: { app_name: string; code: string };
      update: { $set: Record<string, unknown> };
      upsert: boolean;
    }> = [];
    const model = {
      bulkWrite: async (
        operations: Array<{
          updateOne: {
            filter: { app_name: string; code: string };
            update: { $set: Record<string, unknown> };
            upsert: boolean;
          };
        }>,
      ) => {
        let inserted = 0;
        let updated = 0;
        for (const { updateOne } of operations) {
          const { filter, update, upsert } = updateOne;
          calls.push({ filter, update, upsert });
          const key = `${filter.app_name}:${filter.code}`;
          if (documents.has(key)) {
            const existing = documents.get(key) ?? {};
            const changed = Object.entries(update.$set).some(
              ([field, value]) => JSON.stringify(existing[field]) !== JSON.stringify(value),
            );
            documents.set(key, { ...existing, ...update.$set });
            if (changed) updated += 1;
          } else if (upsert) {
            documents.set(key, { ...update.$set });
            inserted += 1;
          }
        }
        return { upsertedCount: inserted, modifiedCount: updated };
      },
    } as unknown as Model<IRole>;

    const seed = parseSeedFile(sample, "vynzo");
    expect(await seedRoles(model, seed)).toEqual({ inserted: 1, updated: 0, total: 1 });
    expect(await seedRoles(model, seed)).toEqual({ inserted: 0, updated: 0, total: 0 });
    expect(calls.every((call) => call.upsert === true)).toBe(true);

    await seedRoles(model, parseSeedFile(sample, "other"));
    expect(documents.get("vynzo:OWNER")?.app_name).toBe("vynzo");
    expect(documents.get("other:OWNER")?.app_name).toBe("other");
  });

  it("upserts roles with app-scoped filters and reports counts", async () => {
    const bulkWrite = vi
      .fn()
      .mockResolvedValue({ upsertedCount: 2, modifiedCount: 1 });
    const model = { bulkWrite } as unknown as Model<IRole>;

    const counts = await seedRoles(model, parseSeedFile(sample, "vynzo"));

    expect(counts).toEqual({ inserted: 2, updated: 1, total: 3 });
    const operations = bulkWrite.mock.calls[0]?.[0] as Array<Record<string, unknown>>;
    expect(operations).toHaveLength(1);
    expect(operations[0]).toHaveProperty("updateOne");
    const operation = operations[0]?.updateOne as Record<string, unknown>;
    expect(operation.filter).toEqual({ app_name: "vynzo", code: "OWNER" });
  });
});
