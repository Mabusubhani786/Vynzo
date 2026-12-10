import mongoose from "mongoose";
import { logger } from "../../shared/utils/logger.ts";
import { buildMongoUri } from "./mongo-uri.ts";

/** Host/scheme only — never include userinfo or the raw connection string. */
const describeTarget = (uri: string): string => {
  try {
    const parsed = new URL(uri);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return "unparseable-uri";
  }
};

const connectDB = async (options?: mongoose.ConnectOptions, databaseUri?: string): Promise<void> => {
  const uri = databaseUri ?? buildMongoUri();
  const target = describeTarget(uri);
  logger.info({ target }, "Connecting to MongoDB");
  try {
    await mongoose.connect(uri, options);
    logger.info("MongoDB connected");
  } catch (error) {
    // Log only the error class and driver code; the raw error can embed credentials.
    logger.error(
      {
        name: error instanceof Error ? error.name : "Unknown",
        code: (error as { code?: string } | null)?.code ?? undefined,
        target,
      },
      "MongoDB connection failed",
    );
    throw error;
  }
};

export default connectDB;
