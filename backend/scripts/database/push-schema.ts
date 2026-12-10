import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import "../../prisma.config.ts";
import { connectPrisma, disconnectPrisma, getPrisma } from "../../src/infrastructure/db/prisma.ts";
import { listCollections } from "../../src/infrastructure/db/mongo-commands.ts";
import { customIndexes } from "./custom-indexes.ts";
import { pushFields } from "./push-fields.ts";

const legacyCollections = ["user", "user_auth_token", "user_notification"];
const prisma = createRequire(import.meta.url).resolve("prisma/build/index.js");
const schema = "prisma/schema.prisma";
const additions = /^\s*\[\+\]/m;
const removals = /^\s*\[-\]/m;
const indexNames = z.array(z.object({ name: z.string() }));
const run = (...args: string[]) => spawnSync(process.execPath, [prisma, ...args], { encoding: "utf8" });

class PushError extends Error {}

async function databaseStep<T>(description: string, runStep: () => Promise<T>): Promise<T> {
  try {
    return await runStep();
  } catch (error) {
    const code = error instanceof Prisma.PrismaClientInitializationError ? error.errorCode
      : error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined;
    const mongoCode = error instanceof Prisma.PrismaClientKnownRequestError ? error.meta?.code : undefined;
    const codes = [code, mongoCode].filter((value) =>
      (typeof value === "string" || typeof value === "number") && /^(?:P\d{4}|\d+)$/.test(String(value)));
    throw new PushError(`Could not ${description}${codes.length ? ` (${codes.join(", ")})` : ""}.`);
  }
}

function compare(target: string) {
  const diff = run("migrate", "diff", "--from-schema-datasource", schema, "--to-schema-datamodel", target, "--exit-code");
  if (diff.status !== 0 && diff.status !== 2) {
    throw new PushError("Prisma could not compare the configured database with its schema.");
  }
  return diff.stdout;
}

async function retainCustomIndexes(collections: ReadonlySet<string>) {
  const client = getPrisma();
  const options = { pipeline: [{ $indexStats: {} }, { $project: { name: 1 } }] };
  const indexStats = {
    member: () => client.member.aggregateRaw(options),
    project_event_outbox: () => client.projectEventOutbox.aggregateRaw(options),
    webhook_delivery: () => client.webhookDelivery.aggregateRaw(options),
  };
  let source = readFileSync(schema, "utf8");
  for (const collection of Object.keys(indexStats) as Array<keyof typeof indexStats>) {
    if (!collections.has(collection)) continue;
    const indexes = await databaseStep(`read the MongoDB indexes on ${collection}`, async () =>
      indexNames.parse(await indexStats[collection]()));
    const existing = new Set(indexes.map(({ name }) => name));
    source = source.replace(/^model\s+\w+\s*\{[\s\S]*?^\}/gm, (model) => {
      if (!model.includes(`@@map("${collection}")`)) return model;
      // Prisma 6 compares keys and uniqueness for these indexes but cannot represent their sparse or TTL options.
      // Include only indexes that already exist, and use this schema solely for diff and push.
      const indexes = customIndexes[collection].flatMap((index) => {
        if (!existing.has(index.name) || new RegExp(`\\bmap\\s*:\\s*"${index.name}"`).test(model)) return [];
        const attribute = "unique" in index && index.unique ? "unique" : "index";
        return [`  @@${attribute}([${Object.keys(index.key).join(", ")}], map: "${index.name}")`];
      });
      return indexes.length ? `${model.slice(0, -1)}${indexes.join("\n")}\n}` : model;
    });
  }
  return source;
}

function push(target: string, diff: string) {
  if (removals.test(diff)) {
    console.error(diff.trim());
    throw new PushError("Prisma push stopped because this diff includes removals. Review the indexes before applying changes.");
  }
  const result = run("db", "push", "--schema", target, "--skip-generate");
  if (result.status !== 0) {
    const code = result.stderr.match(/\bP\d{4}\b/)?.[0];
    throw new PushError(`Prisma push failed. Check the connection or conflicting indexes.${code ? ` (${code})` : ""}`);
  }
  console.log(result.stdout.trim());
}

async function main() {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new PushError("Configure a MongoDB connection string before pushing the Prisma schema.");
  await databaseStep("connect to MongoDB", () => connectPrisma(uri));
  try {
    // Atlas can reject a listCollections filter using `$in`.
    const rows = await databaseStep("list MongoDB collections", () => listCollections(getPrisma()));
    const collections = new Set(rows.map(({ name }) => name));
    if (legacyCollections.some((name) => collections.has(name))) {
      throw new PushError("Migrate the existing member collections with node --import tsx scripts/maintenance/migrate-member-names.ts before setup.");
    }
    const diff = compare(schema);
    if (!additions.test(diff)) {
      console.log("No Prisma collections or indexes need to be added.");
    } else if (!removals.test(diff)) {
      push(schema, diff);
    } else {
      const source = await retainCustomIndexes(collections);
      const directory = mkdtempSync(join(tmpdir(), "vynzo-prisma-push-"));
      try {
        const target = join(directory, "schema.prisma");
        writeFileSync(target, source);
        push(target, compare(target));
      } finally {
        rmSync(directory, { recursive: true, force: true });
      }
    }

    const fields = await databaseStep("check and backfill MongoDB document fields", () => pushFields(getPrisma(), collections));
    console.log(fields.length ? fields.join("\n") : "No missing Prisma document fields require attention.");
  } finally {
    await disconnectPrisma();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof PushError ? error.message : "Could not push the configured MongoDB schema.");
  process.exitCode = 1;
});
