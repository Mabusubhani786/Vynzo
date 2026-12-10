import type { Prisma } from "@prisma/client";
import { buildMongoUri, prismaSetupUri } from "../../src/infrastructure/db/mongo-uri.ts";
import { connectPrisma, disconnectPrisma, getPrisma } from "../../src/infrastructure/db/prisma.ts";
import { logger } from "../../src/shared/utils/logger.ts";

// Prisma's MongoDB schema cannot declare sparse, partial, or TTL options.
const customIndexes: Record<string, Prisma.InputJsonObject[]> = {
  member: [
    { name: "member_id_1", key: { member_id: 1 }, sparse: true, unique: true },
    { name: "email_1", key: { email: 1 }, sparse: true, unique: true },
    { name: "member_name_1", key: { member_name: 1 }, sparse: true, unique: true },
    { name: "workspace_id_1", key: { workspace_id: 1 }, sparse: true },
  ],
  role: [
    { name: "app_name_1_code_1", key: { app_name: 1, code: 1 }, unique: true,
      partialFilterExpression: { code: { $exists: true } } },
    { name: "app_name_1_id_1", key: { app_name: 1, id: 1 }, unique: true,
      partialFilterExpression: { id: { $type: "number" } } },
  ],
  project_event_outbox: [
    { name: "notice_next_at_1", key: { notice_next_at: 1 }, sparse: true },
    { name: "purge_at_1", key: { purge_at: 1 }, expireAfterSeconds: 0 },
  ],
  webhook_delivery: [
    { name: "purge_at_1", key: { purge_at: 1 }, expireAfterSeconds: 0 },
  ],
};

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
