import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { WorkspaceMember } from "../src/schemas/collections/workspace-member.schema.ts";
import { WorkspaceMembership } from "../src/schemas/collections/workspace-membership.schema.ts";

const main = async (): Promise<void> => {
  const apply = process.argv.includes("--apply");
  await connectDB();
  try {
    const accessRows = await WorkspaceMember.find({}).select("workspace_id member_id role_code").lean().exec();
    const rows = accessRows.map((row) => ({
      workspace_id: row.workspace_id,
      user_id: row.member_id,
      role_code: row.role_code,
    }));

    if (apply) {
      await WorkspaceMembership.deleteMany({}).exec();
      if (rows.length > 0) await WorkspaceMembership.insertMany(rows);
    }

    console.log(
      JSON.stringify(
        {
          mode: apply ? "apply" : "dry-run",
          source_rows: rows.length,
          rows: apply ? await WorkspaceMembership.countDocuments().exec() : null,
          preview: apply ? null : rows,
        },
        null,
        2,
      ),
    );
  } finally {
    await mongoose.disconnect();
  }
};

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
