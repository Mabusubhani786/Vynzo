import { countDocuments, listCollections } from "../../src/infrastructure/db/mongo-commands.ts";
import { buildMongoUri, mongoDatabaseName } from "../../src/infrastructure/db/mongo-uri.ts";
import { connectPrisma, disconnectPrisma, getPrisma } from "../../src/infrastructure/db/prisma.ts";

async function main() {
  const [mode, expectedDatabase, ...rest] = process.argv.slice(2);
  if (rest.length || (mode !== undefined && (mode !== "--apply" || !expectedDatabase))) {
    throw new Error("Usage: npm run db:drop [-- --apply <expected-database>]");
  }

  const uri = buildMongoUri();
  const database = mongoDatabaseName(uri);
  if (expectedDatabase && database !== expectedDatabase) {
    throw new Error(`Unexpected database name: ${database}. Expected ${expectedDatabase}.`);
  }
  await connectPrisma(uri);
  try {
    const prisma = getPrisma();
    const collections = await listCollections(prisma);
    if (!collections.length) {
      console.log("No collections to drop.");
      return;
    }
    const summary = await Promise.all(collections.map(async ({ name }) => ({
      collection: name,
      documents: await countDocuments(prisma, name),
    })));

    if (mode !== "--apply") {
      console.log("Dry run — nothing was dropped.");
      console.table(summary);
      console.log("Run with -- --apply <expected-database> to drop all collections.");
      return;
    }

    await prisma.$runCommandRaw({ dropDatabase: 1 });
    const documents = summary.reduce((total, item) => total + item.documents, 0);
    console.log(`Dropped ${summary.length} collections (${documents} documents) from ${database}.`);
  } finally {
    await disconnectPrisma();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Drop failed: ${message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, "<redacted-uri>")}`);
  process.exitCode = 1;
});
