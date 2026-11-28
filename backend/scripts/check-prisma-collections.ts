import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const collectionsDir = resolve(root, "src/schemas/collections");
const schema = readFileSync(resolve(root, "prisma/schema.prisma"), "utf8");

const mongooseCollections = readdirSync(collectionsDir)
  .filter((file) => file.endsWith(".schema.ts"))
  .flatMap((file) =>
    [
      ...readFileSync(resolve(collectionsDir, file), "utf8").matchAll(
        /collection:\s*"([^"]+)"/g,
      ),
    ].map((match) => match[1]),
  );

const prismaCollections = [...schema.matchAll(/@@map\("([^"]+)"\)/g)].map(
  (match) => match[1],
);

const missing = mongooseCollections.filter((name) => !prismaCollections.includes(name));
const extra = prismaCollections.filter((name) => !mongooseCollections.includes(name));

if (missing.length || extra.length) {
  if (missing.length) {
    console.error(`Missing Prisma models for collections: ${missing.join(", ")}`);
  }
  if (extra.length) {
    console.error(`Prisma models without a Mongoose collection: ${extra.join(", ")}`);
  }
  process.exit(1);
}

console.log(`All ${mongooseCollections.length} collections are mapped in prisma/schema.prisma`);
