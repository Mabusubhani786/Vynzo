import dotenv from "dotenv";
import mongoose from "mongoose";
import { logger } from "../../shared/utils/logger.ts";

dotenv.config();

const buildMongoUri = (): string => {
  const envUri = process.env.MONGODB_URI;
  if (envUri) return envUri;

  const member = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  const host = process.env.DB_HOST;
  const dbName = process.env.DB_NAME;
  const options = process.env.DB_OPTIONS;

  if (!member || !password || !host || !dbName) {
    throw new Error(
      "Missing one or more required DB env vars: DB_USER, DB_PASSWORD, DB_HOST, DB_NAME",
    );
  }

  const query = options ? `?${options}` : "";
  return `mongodb+srv://${encodeURIComponent(member)}:${encodeURIComponent(password)}@${host}/${dbName}${query}`;
};

/** Host/scheme only — never include userinfo or the raw connection string. */
const describeTarget = (uri: string): string => {
  try {
    const parsed = new URL(uri);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return "unparseable-uri";
  }
};

const connectDB = async (options?: mongoose.ConnectOptions, setupUri?: string): Promise<void> => {
  const uri = setupUri ?? buildMongoUri();
  const target = describeTarget(uri);
  const source = setupUri ? "Prisma setup" : process.env.MONGODB_URI ? "MONGODB_URI" : "DB_*";
  logger.info({ target, source }, "Connecting to MongoDB");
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
        source,
      },
      "MongoDB connection failed",
    );
    throw error;
  }
};

export default connectDB;
