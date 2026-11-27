import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { Board, Column, Project, Task, Team } from "../src/modules/domain/models.ts";
import IdentityRole from "../src/modules/identity/role.model.ts";
import IdentitySession from "../src/modules/identity/session.model.ts";
import IdentityUser from "../src/modules/identity/user.model.ts";
import IdentityWorkspace from "../src/modules/identity/workspace.model.ts";
import JwtAuth from "../src/modules/jwt_auth.model.ts";
import LegacyUser from "../src/modules/user.model.ts";
import Invitation from "../src/modules/workspace/invitation.model.ts";
import WorkspaceMembership from "../src/modules/workspace/workspace-membership.model.ts";

const models = [
  IdentityUser,
  IdentityRole,
  IdentityWorkspace,
  IdentitySession,
  LegacyUser,
  JwtAuth,
  WorkspaceMembership,
  Invitation,
  Project,
  Team,
  Board,
  Column,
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
