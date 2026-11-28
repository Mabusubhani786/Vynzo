import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { logger } from "../src/shared/utils/logger.ts";

const main = async (): Promise<void> => {
  await connectDB();
  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB connection unavailable");
    await db.collection("user").createIndex(
      { user_name: 1 },
      { unique: true, sparse: true, name: "user_name_1" },
    );
    logger.info("Ensured sparse unique index on user.user_name");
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
