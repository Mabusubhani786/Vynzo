import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import Role from "../src/modules/identity/role.model.ts";
import User from "../src/modules/identity/user.model.ts";
import Workspace from "../src/modules/identity/workspace.model.ts";
import {
  parseCollectionSeed,
  seedCollection,
  type SeedModel,
} from "../src/modules/identity/seeds/generic.seed.ts";
import { logger } from "../src/shared/utils/logger.ts";

const getArg = (name: string): string | undefined => {
  const index = process.argv.indexOf(`--${name}`);
  if (index < 0) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`Missing value for --${name}`);
  }
  return value;
};

const models = { role: Role, user: User, workspace: Workspace } as const;

const main = async (): Promise<void> => {
  const file = getArg("file");
  if (!file) throw new Error("--file is required");
  const raw = JSON.parse(readFileSync(resolve(process.cwd(), file), "utf8")) as unknown;
  const seed = parseCollectionSeed(raw, getArg("app"));
  const model = models[seed.collection] as unknown as SeedModel;

  await connectDB();
  try {
    const counts = await seedCollection(model, seed);
    logger.info(
      { app_name: seed.app_name, collection: seed.collection, ...counts },
      "Seed complete",
    );
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error: unknown) => {
  logger.error(
    { name: error instanceof Error ? error.name : "Unknown" },
    "Seed failed",
  );
  process.exit(1);
});
