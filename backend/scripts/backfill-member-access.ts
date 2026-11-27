import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import { Project, Task } from "../src/modules/domain/models.ts";
import Workspace from "../src/modules/identity/workspace.model.ts";
import {
  syncProjectMembers,
  syncTaskMembers,
  syncWorkspaceMember,
} from "../src/modules/member-access/repository.ts";
import { ProjectMembership, TaskMember, WorkspaceMember } from "../src/modules/member-access/models.ts";

const main = async (): Promise<void> => {
  const apply = process.argv.includes("--apply");
  await connectDB();
  try {
    const workspaces = await Workspace.find({ status: "active" }).lean().exec();
    const projects = await Project.find({ status: "active" }).lean().exec();
    const tasks = await Task.find({ status: "active", deleted_at: null }).lean().exec();
    const workspaceRows = workspaces.reduce(
      (total, workspace) =>
        total + (workspace.workspace_members_ids ?? []).filter((member) => member.status === "active").length,
      0,
    );

    if (apply) {
      await Promise.all([
        WorkspaceMember.deleteMany({}).exec(),
        ProjectMembership.deleteMany({}).exec(),
        TaskMember.deleteMany({}).exec(),
      ]);
      for (const workspace of workspaces) {
        for (const member of workspace.workspace_members_ids ?? []) {
          if (member.status !== "active") continue;
          await syncWorkspaceMember({
            workspace_id: workspace.workspace_id,
            member_id: member.user_id,
            role_code: member.role_code,
          });
        }
      }
      for (const project of projects) {
        await syncProjectMembers({
          workspace_id: project.workspace_id,
          project_id: project.project_id,
          project_name: project.name,
        });
      }
      for (const task of tasks) {
        await syncTaskMembers({
          project_id: task.project_id,
          task_id: task.task_id,
          task_title: task.title,
          ...(task.assignee_id ? { assignee_id: task.assignee_id } : {}),
          reporter_id: task.reporter_id,
        });
      }
    }

    console.log(
      JSON.stringify(
        {
          mode: apply ? "apply" : "dry-run",
          source: {
            workspaces: workspaces.length,
            workspace_members: workspaceRows,
            projects: projects.length,
            tasks: tasks.length,
          },
          target: apply
            ? {
                workspace_member: await WorkspaceMember.countDocuments().exec(),
                project_membership: await ProjectMembership.countDocuments().exec(),
                task_member: await TaskMember.countDocuments().exec(),
              }
            : null,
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
