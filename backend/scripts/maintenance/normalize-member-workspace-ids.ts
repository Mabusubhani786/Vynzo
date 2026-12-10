import mongoose from "mongoose";
import connectDB from "../../src/infrastructure/db/dbConfig.ts";
import { Member } from "../../src/schemas/collections/member.schema.ts";

async function main() {
  const [mode, database, ...rest] = process.argv.slice(2);
  if (rest.length || (mode !== undefined && (mode !== "--apply" || !database))) {
    throw new Error("Usage: node --import tsx scripts/maintenance/normalize-member-workspace-ids.ts [--apply <expected-database>]");
  }
  await connectDB({ autoCreate: false, autoIndex: false });
  try {
    if (database && mongoose.connection.name !== database) throw new Error("Unexpected database name");
    // MongoDB's null equality filter also matches documents missing the field.
    const filter = { workspace_id: null };
    const matched = await Member.collection.countDocuments(filter);
    const changed = mode === "--apply"
      ? (await Member.collection.updateMany(filter, { $set: { workspace_id: "" } })).modifiedCount
      : 0;
    console.log({ matched, changed });
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(() => {
  console.error("Workspace ID normalization failed. Check the connection and expected database name.");
  process.exitCode = 1;
});
