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

const prismaModels = [...schema.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)]
  .map(([, name, body = ""]) => ({
    name,
    collection: body.match(/@@map\("([^"]+)"\)/)?.[1],
    idFields: body.split("\n").map((line) => line.split("//")[0]!.trim())
      .filter((line) => /(?:^|\s)@id(?:\s|$)/.test(line)),
  }));
const prismaCollections = prismaModels.map(({ collection }) => collection);
const invalidIds = prismaModels.filter(({ idFields }) => {
  const [field] = idFields;
  return idFields.length !== 1 || !field || !/^id\s+String\s/.test(field)
    || !/@map\("_id"\)/.test(field) || !/@db\.ObjectId\b/.test(field);
});

const missing = mongooseCollections.filter((name) => !prismaCollections.includes(name));
const extra = prismaCollections.filter((name) => !mongooseCollections.includes(name));
const duplicateMappings = [...new Set(
  prismaCollections.filter((name, index) => prismaCollections.indexOf(name) !== index),
)];

if (missing.length || extra.length || invalidIds.length || duplicateMappings.length) {
  if (missing.length) {
    console.error(`Missing Prisma models for collections: ${missing.join(", ")}`);
  }
  if (extra.length) {
    const unmapped = prismaModels.filter(({ collection }) => !mongooseCollections.includes(collection));
    console.error(`Prisma models without a Mongoose collection: ${unmapped.map(({ name }) => name).join(", ")}`);
  }
  if (invalidIds.length) {
    console.error(`Prisma models must expose MongoDB ObjectId as id: ${invalidIds.map(({ name }) => name).join(", ")}`);
  }
  if (duplicateMappings.length) {
    console.error(`Collections mapped by multiple Prisma models: ${duplicateMappings.join(", ")}`);
  }
  process.exit(1);
}

console.log(`All ${mongooseCollections.length} collections are mapped and expose their primary key as id in Prisma`);
