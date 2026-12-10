import { buildMongoUri, mongoDatabaseName } from "../../src/infrastructure/db/mongo-uri.ts";
import { connectPrisma, disconnectPrisma, getPrisma } from "../../src/infrastructure/db/prisma.ts";

async function main() {
  const [mode, database, ...rest] = process.argv.slice(2);
  if (rest.length || (mode !== undefined && (mode !== "--apply" || !database))) {
    throw new Error("Usage: node --import tsx scripts/maintenance/normalize-member-workspace-ids.ts [--apply <expected-database>]");
  }
  const uri = buildMongoUri();
  if (database && mongoDatabaseName(uri) !== database) throw new Error("Unexpected database name");
  await connectPrisma(uri);
  try {
    const member = getPrisma().member;
    const where = { OR: [{ workspace_id: null }, { workspace_id: { isSet: false } }] };
    const matched = await member.count({ where });
    const changed = mode === "--apply"
      ? (await member.updateMany({ where, data: { workspace_id: "" } })).count
      : 0;
    console.log({ matched, changed });
  } finally {
    await disconnectPrisma();
  }
}

main().catch(() => {
  console.error("Workspace ID normalization failed. Check the connection and expected database name.");
  process.exitCode = 1;
});
