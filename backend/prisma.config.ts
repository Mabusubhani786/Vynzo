import "dotenv/config";
import { defineConfig } from "prisma/config";

const buildUrl = (): string | undefined => {
  if (process.env.DATABASE_URL || process.env.MONGODB_URI) {
    return process.env.DATABASE_URL ?? process.env.MONGODB_URI;
  }

  const { DB_USER, DB_PASSWORD, DB_HOST, DB_NAME, DB_OPTIONS } = process.env;
  if (!DB_USER || !DB_PASSWORD || !DB_HOST || !DB_NAME) return undefined;

  const query = DB_OPTIONS ? `?${DB_OPTIONS}` : "";
  return `mongodb+srv://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}/${DB_NAME}${query}`;
};

const url = buildUrl();
if (url) process.env.DATABASE_URL = url;

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: url ? { url } : {},
});
