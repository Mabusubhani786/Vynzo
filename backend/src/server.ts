import connectDB from "./infrastructure/db/dbConfig.ts";
import { getEnv } from "./config/env.ts";
import { logger } from "./shared/utils/logger.ts";
import { buildApp } from "./app/build_app.ts";

const start = async (): Promise<void> => {
  const env = getEnv();
  await connectDB({ autoCreate: false, autoIndex: false });
  const app = await buildApp({ startWorkers: true });
  // Socket.IO attaches to the primary HTTP server, so bind a single address.
  await app.listen({ port: env.PORT, host: env.API_BIND_ADDRESS });
  logger.info({ port: env.PORT }, "Server listening");
};

start().catch((error: unknown) => {
  logger.error(
    { name: error instanceof Error ? error.name : "Unknown" },
    "Failed to start server",
  );
  process.exit(1);
});
