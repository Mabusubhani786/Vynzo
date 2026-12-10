import mongoose from "mongoose";
import connectDB from "../../src/infrastructure/db/dbConfig.ts";
import { cleanLegacySessionFields } from "../../src/infrastructure/db/legacy-session-cleanup.ts";

async function main() {
  const [mode, database, ...rest] = process.argv.slice(2);
  if (rest.length || (mode !== undefined && (mode !== "--apply" || !database))) {
    throw new Error("Usage: node --import tsx scripts/maintenance/clean-legacy-sessions.ts [--apply <expected-database>]");
  }
  await connectDB({ autoCreate: false, autoIndex: false });
  try {
    if (database && mongoose.connection.name !== database) throw new Error("Unexpected database name");
    console.log(await cleanLegacySessionFields(mode === "--apply"));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(() => {
  console.error("Session cleanup failed. Check the connection and use --apply <expected-database> to write changes.");
  process.exitCode = 1;
});
