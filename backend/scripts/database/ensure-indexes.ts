import { buildMongoUri, prismaSetupUri } from "../../src/infrastructure/db/mongo-uri.ts";
import { connectPrisma, disconnectPrisma, getPrisma } from "../../src/infrastructure/db/prisma.ts";
import { logger } from "../../src/shared/utils/logger.ts";
import { customIndexes } from "./custom-indexes.ts";

async function main() {
  const uri = process.argv[2] === "--prisma-target" ? prismaSetupUri() : buildMongoUri();
  if (!uri) throw new Error("Configure DATABASE_URL for Prisma setup");
  await connectPrisma(uri);
  try {
    const prisma = getPrisma();
    for (const [collection, indexes] of Object.entries(customIndexes)) {
      await prisma.$runCommandRaw({ createIndexes: collection, indexes });
    }
    logger.info("Ensured MongoDB sparse, partial, and TTL indexes");
  } finally {
    await disconnectPrisma();
  }
}

main().catch((error: unknown) => {
  logger.error({ name: error instanceof Error ? error.name : "Unknown" }, "Index creation failed");
  process.exitCode = 1;
});
