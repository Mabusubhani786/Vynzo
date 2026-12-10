import { cleanLegacySessionFields } from "../../src/infrastructure/db/legacy-session-cleanup.ts";
import { buildMongoUri, mongoDatabaseName } from "../../src/infrastructure/db/mongo-uri.ts";
import { connectPrisma, disconnectPrisma } from "../../src/infrastructure/db/prisma.ts";

async function main() {
  const [mode, database, ...rest] = process.argv.slice(2);
  if (rest.length || (mode !== undefined && (mode !== "--apply" || !database))) {
    throw new Error("Usage: node --import tsx scripts/maintenance/clean-legacy-sessions.ts [--apply <expected-database>]");
  }
  const uri = buildMongoUri();
  if (database && mongoDatabaseName(uri) !== database) throw new Error("Unexpected database name");
  await connectPrisma(uri);
  try {
    console.log(await cleanLegacySessionFields(mode === "--apply"));
  } finally {
    await disconnectPrisma();
  }
}

main().catch(() => {
  console.error("Session cleanup failed. Check the connection and use --apply <expected-database> to write changes.");
  process.exitCode = 1;
});
