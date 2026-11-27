import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import User from "../src/modules/identity/user.model.ts";
import Workspace from "../src/modules/identity/workspace.model.ts";
import WorkspaceMembership from "../src/modules/workspace/workspace-membership.model.ts";

const canonicalUserId = (id: string, docs: Array<{ user_id: string; _id: unknown }>): string => {
  const match = docs.find((doc) => doc.user_id === id || String(doc._id) === id);
  return match?.user_id ?? id;
};

const main = async (): Promise<void> => {
  const apply = process.argv.includes("--apply");
  await connectDB();
  try {
    const workspaces = await Workspace.find({ status: "active" }).lean().exec();
    const users = (await User.find({}).select("user_id").lean().exec()) as Array<{
      user_id: string;
      _id: unknown;
    }>;
    const rows = workspaces.flatMap((workspace) =>
      (workspace.workspace_members_ids ?? [])
        .filter((member) => member.status === "active")
        .map((member) => ({
          workspace_id: workspace.workspace_id,
          user_id: canonicalUserId(member.user_id, users),
          role_code: member.role_code,
        })),
    );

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
