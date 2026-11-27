import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { Project } from "../src/schemas/collections/project.schema.ts";
import { WorkspaceMembership } from "../src/schemas/collections/workspace-membership.schema.ts";

const main = async (): Promise<void> => {
  const apply = process.argv.includes("--apply");
  await connectDB();
  try {
    const db = mongoose.connection.db!;
    const workspaces = await db.collection("workspace").find({}).toArray();
    const memberships = await WorkspaceMembership.find({ status: "active" }).lean().exec();
    const projects = await Project.find({ status: "active" }).lean().exec();

    const rows = workspaces.map((workspace) => {
      const workspaceId = String(workspace.workspace_id);
      return {
        workspace_id: workspaceId,
        total_members: memberships.filter((m) => m.workspace_id === workspaceId).length,
        total_projects: projects.filter((p) => p.workspace_id === workspaceId).length,
      };
    });

    if (apply) {
      for (const row of rows) {
        await db.collection("workspace").updateOne(
          { workspace_id: row.workspace_id },
          {
            $set: {
              total_members: row.total_members,
              total_projects: row.total_projects,
              created_by: workspaceCreatedBy(workspaces, row.workspace_id),
              updated_by: "System",
            },
            $unset: { workspace_members_ids: "", project_ids: "" },
          },
        );
      }
    }

    console.log(
      JSON.stringify(
        {
          mode: apply ? "apply" : "dry-run",
          rows,
        },
        null,
        2,
      ),
    );
  } finally {
    await mongoose.disconnect();
  }
};

const workspaceCreatedBy = (workspaces: Array<Record<string, unknown>>, workspaceId: string): string => {
  const workspace = workspaces.find((item) => String(item.workspace_id) === workspaceId);
  const value = workspace?.created_by;
  return typeof value === "string" && value.length > 0 ? value : "System";
};

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
