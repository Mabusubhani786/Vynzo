import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { Invitation } from "../src/schemas/collections/invitation.schema.ts";
import { Project } from "../src/schemas/collections/project.schema.ts";
import { Role as IdentityRole } from "../src/schemas/collections/role.schema.ts";
import { UserAuthToken as IdentitySession } from "../src/schemas/collections/user_auth_token.schema.ts";
import { User as IdentityUser } from "../src/schemas/collections/user.schema.ts";
import { Workspace as IdentityWorkspace } from "../src/schemas/collections/workspace.schema.ts";
import { WorkspaceMembership } from "../src/schemas/collections/workspace_membership.schema.ts";
import { Task } from "../src/schemas/collections/task.schema.ts";
import { Team } from "../src/schemas/collections/team.schema.ts";

const models = [
  IdentityUser,
  IdentityRole,
  IdentityWorkspace,
  IdentitySession,
  WorkspaceMembership,
  Invitation,
  Project,
  Team,
  Task,
];

const collections = [...new Set(models.map((model) => model.collection.collectionName))];

const main = async (): Promise<void> => {
  const dryRun = process.argv.includes("--dry-run");
  const apply = process.argv.includes("--apply") || !dryRun;
  await connectDB();
  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB connection is not ready");

    const report: Record<string, { with_version_key: number; removed: number }> = {};

    for (const name of collections) {
      const collection = db.collection(name);
      const withVersionKey = await collection.countDocuments({ __v: { $exists: true } });
      const result = apply
        ? await collection.updateMany({ __v: { $exists: true } }, { $unset: { __v: "" } })
        : null;
      report[name] = {
        with_version_key: withVersionKey,
        removed: result?.modifiedCount ?? 0,
      };
    }

    console.log(
      JSON.stringify(
        {
          mode: apply ? "apply" : "dry-run",
          backup_required_before_apply: true,
          collections: report,
        },
        null,
        2,
      ),
    );

    if (!apply) {
      console.error("Dry run only. Re-run without --dry-run to remove __v.");
    }
  } finally {
    await mongoose.disconnect();
  }
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.name : "Unknown");
  process.exit(1);
});
