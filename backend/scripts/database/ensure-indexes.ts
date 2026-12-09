import mongoose from "mongoose";
import connectDB from "../../src/infrastructure/db/dbConfig.ts";
import { logger } from "../../src/shared/utils/logger.ts";
import { MemberNotification } from "../../src/schemas/collections/collaboration.schema.ts";
import { ProjectEventOutbox, TaskRecurrence, WebhookDelivery } from "../../src/schemas/collections/integration.schema.ts";

const main = async (): Promise<void> => {
  const prismaTarget = process.argv[2] === "--prisma-target";
  if (prismaTarget) await import("../../prisma.config.ts");
  await connectDB(undefined, prismaTarget ? process.env.DATABASE_URL : undefined);
  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB connection unavailable");
    await db.collection("member").createIndex(
      { member_name: 1 },
      { unique: true, sparse: true, name: "member_name_1" },
    );
    await Promise.all([MemberNotification.init(), ProjectEventOutbox.init(), TaskRecurrence.init(), WebhookDelivery.init()]);
    logger.info("Ensured member, inbox, outbox, receipt, and recurrence indexes");
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error: unknown) => {
  logger.error(
    { name: error instanceof Error ? error.name : "Unknown" },
    "Index creation failed",
  );
  process.exit(1);
});
