import mongoose from "mongoose";
import connectDB from "../../src/infrastructure/db/dbConfig.ts";

async function main() {
  const [mode, expectedDatabase, ...rest] = process.argv.slice(2);
  if (rest.length || (mode !== undefined && (mode !== "--apply" || !expectedDatabase))) {
    throw new Error("Usage: npm run db:drop [-- --apply <expected-database>]");
  }

  await connectDB({ autoCreate: false, autoIndex: false });
  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("Connected database is unavailable.");
    if (expectedDatabase && db.databaseName !== expectedDatabase) {
      throw new Error(`Unexpected database name: ${db.databaseName}. Expected ${expectedDatabase}.`);
    }

    const collections = await db.listCollections({}, { nameOnly: true }).toArray();
    if (!collections.length) {
      console.log("No collections to drop.");
      return;
    }
    const summary = await Promise.all(collections.map(async ({ name }) => ({
      collection: name,
      documents: await db.collection(name).countDocuments(),
    })));

    if (mode !== "--apply") {
      console.log("Dry run — nothing was dropped.");
      console.table(summary);
      console.log("Run with -- --apply <expected-database> to drop all collections.");
      return;
    }

    await db.dropDatabase();
    const documents = summary.reduce((total, item) => total + item.documents, 0);
    console.log(`Dropped ${summary.length} collections (${documents} documents) from ${db.databaseName}.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Drop failed: ${message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, "<redacted-uri>")}`);
  process.exitCode = 1;
});
