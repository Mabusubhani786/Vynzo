import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { Role } from "../src/schemas/collections/role.schema.ts";
import { dropLegacyRoleIndex } from "../src/seeds/role_index.ts";
import {
  parseSeedFile,
  seedRoles,
} from "../src/seeds/roles.seed.ts";
import { logger } from "../src/shared/utils/logger.ts";

const getArg = (name: string): string | undefined => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
};

const main = async (): Promise<void> => {
  const file = getArg("file") ?? "src/seeds/roles.json";
  const raw = JSON.parse(readFileSync(resolve(process.cwd(), file), "utf8")) as unknown;
  const seed = parseSeedFile(raw, getArg("app"));
  await connectDB();
  try {
    await dropLegacyRoleIndex(Role.collection as never);
    await Role.createIndexes();
    const counts = await seedRoles(Role, seed);
    logger.info({ app_name: seed.app_name, ...counts }, "Role seed complete");
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error: unknown) => {
  logger.error(
    { name: error instanceof Error ? error.name : "Unknown" },
    "Role seed failed",
  );
  process.exit(1);
});
