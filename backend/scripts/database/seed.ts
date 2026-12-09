import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import mongoose from "mongoose";
import { ZodError } from "zod";
import connectDB from "../../src/infrastructure/db/dbConfig.ts";
import { Role } from "../../src/schemas/collections/role.schema.ts";
import { Member } from "../../src/schemas/collections/member.schema.ts";
import { Workspace } from "../../src/schemas/collections/workspace.schema.ts";
import {
  buildCollectionUpserts,
  MissingSeedKeyError,
  parseCollectionSeed,
  type SeedModel,
} from "../../src/seeds/generic.seed.ts";
import { parseSeedFile, seedRoles } from "../../src/seeds/roles.seed.ts";
import { logger } from "../../src/shared/utils/logger.ts";

const readSeed = (name: string): unknown =>
  JSON.parse(readFileSync(resolve("src/seeds", name), "utf8"));

let seedFile: string | undefined;

const main = async (): Promise<void> => {
  const { values: { "roles-only": rolesOnly, app } } = parseArgs({
    options: { "roles-only": { type: "boolean" }, app: { type: "string" } },
  });
  if (!rolesOnly && process.env.NODE_ENV === "production") {
    console.error("Sample accounts are for development. Use npm run db:seed -- --roles-only.");
    process.exitCode = 1;
    return;
  }
  seedFile = "roles.json";
  const roles = parseSeedFile(readSeed(seedFile), app);
  const fixtures = rolesOnly ? [] : [
    { model: Member, file: "member.json" },
    { model: Workspace, file: "workspace.json" },
  ].map(({ model, file }) => {
    seedFile = file;
    const seed = parseCollectionSeed(readSeed(file), app);
    return { model, collection: seed.collection, upserts: buildCollectionUpserts(seed) };
  });
  seedFile = undefined;

  await connectDB();
  try {
    await Role.init();
    const indexes = await Role.collection.indexes();
    if (indexes.some(({ name }) => name === "app_name_1_role_code_1")) {
      console.error("Seed stopped. Review the legacy role index app_name_1_role_code_1 before seeding.");
      process.exitCode = 1;
      return;
    }
    for (const { model } of fixtures) await model.init();

    const counts = await seedRoles(Role, roles);
    logger.info({ collection: "role", ...counts }, "Seed complete");
    const now = new Date();
    for (const { model, collection, upserts } of fixtures) {
      const operations = await Promise.all(upserts.map(async ({ filter, update: { $set } }) => {
        let fields = $set;
        if (collection === "member" && typeof $set.role_id === "number") {
          if (typeof $set.role_code !== "string") throw new Error("Seed member role code is required");
          const role = await Role.findOne({
            app_name: roles.app_name,
            id: $set.role_id,
            code: $set.role_code,
            is_active: true,
          }).select("code name").lean().exec();
          if (!role) throw new Error("Seed member role number and code must match an active role");
          fields = { ...fields, role_id: role._id.toHexString(), role_code: role.code, role_name: role.name };
        }
        return {
          updateOne: {
            filter,
            update: { $setOnInsert: { ...fields, created_date: now, updated_date: now } },
            upsert: true,
            timestamps: false,
          },
        };
      }));
      const result = await (model as unknown as SeedModel).bulkWrite(
        operations,
      );
      logger.info({ collection, inserted: result.upsertedCount }, "Seed complete");
    }
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error: unknown) => {
  const inputDetails = error instanceof MissingSeedKeyError
    ? { file: seedFile, field: error.field, problem: "Required key must be non-empty" }
    : error instanceof ZodError
      ? { file: seedFile, issues: error.issues.map(({ path, code }) => ({ path, code })) }
      : { file: seedFile };
  logger.error(
    { name: error instanceof Error ? error.name : "Unknown", ...inputDetails },
    "Seed failed",
  );
  process.exit(1);
});
