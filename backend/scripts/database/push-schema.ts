import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import mongoose from "mongoose";
import "../../prisma.config.ts";

const legacyCollections = ["user", "user_auth_token", "user_notification"];

async function checkMemberCollections() {
  const uri = process.env.DATABASE_URL;
  if (!uri) return false;
  const connection = mongoose.createConnection(uri, { autoCreate: false, autoIndex: false });
  try {
    await connection.asPromise();
    const collections = await connection.db?.listCollections({}, { nameOnly: true }).toArray();
    return collections?.some(({ name }) => legacyCollections.includes(name)) ?? false;
  } finally {
    await connection.close();
  }
}

try {
  if (await checkMemberCollections()) {
    console.error("Migrate the existing member collections with node --import tsx scripts/maintenance/migrate-member-names.ts before setup.");
    process.exit(1);
  }
} catch (error: unknown) {
  const code = error instanceof mongoose.mongo.MongoError ? error.code ?? error.name : undefined;
  console.error("Could not check the configured MongoDB collections.", code ?? "");
  process.exit(1);
}

const prisma = createRequire(import.meta.url).resolve("prisma/build/index.js");
const schema = "prisma/schema.prisma";
const run = (...args: string[]) =>
  spawnSync(process.execPath, [prisma, ...args], { encoding: "utf8" });

const diff = run(
  "migrate", "diff", "--from-schema-datasource", schema,
  "--to-schema-datamodel", schema, "--exit-code",
);

if (diff.status !== 0 && diff.status !== 2) {
  console.error("Prisma could not compare the configured database with its schema.");
  process.exitCode = 1;
} else if (!/^\s*\[\+\]/m.test(diff.stdout)) {
  console.log("No Prisma collections or indexes need to be added.");
} else if (/^\s*\[-\]/m.test(diff.stdout)) {
  console.error(diff.stdout.trim());
  console.error("Prisma push stopped because this diff includes removals. Review the indexes before applying changes.");
  process.exitCode = 1;
} else {
  const push = run("db", "push", "--schema", schema, "--skip-generate");
  if (push.status === 0) {
    console.log(push.stdout.trim());
  } else {
    const code = push.stderr.match(/\bP\d{4}\b/)?.[0];
    console.error("Prisma push failed. Check the connection or conflicting indexes.", code ?? "");
    process.exitCode = 1;
  }
}
