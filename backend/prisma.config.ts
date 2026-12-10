import { defineConfig } from "prisma/config";
import { prismaSetupUri } from "./src/infrastructure/db/mongo-uri.ts";

const url = prismaSetupUri();
if (url) process.env.DATABASE_URL = url;

export default defineConfig({ schema: "prisma/schema.prisma" });
