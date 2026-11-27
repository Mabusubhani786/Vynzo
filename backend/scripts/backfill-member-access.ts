import mongoose from "mongoose";
import connectDB from "../src/infrastructure/db/dbConfig.ts";
import projectMembershipController from "../src/controllers/project_membership.controller.ts";
import taskMemberController from "../src/controllers/task_member.controller.ts";
import workspaceMemberController from "../src/controllers/workspace_member.controller.ts";
import { ProjectMembership } from "../src/schemas/collections/project_membership.schema.ts";
import { Project } from "../src/schemas/collections/project.schema.ts";
import { TaskMember } from "../src/schemas/collections/task_member.schema.ts";
import { Task } from "../src/schemas/collections/task.schema.ts";
import { WorkspaceMember } from "../src/schemas/collections/workspace_member.schema.ts";
import { WorkspaceMembership } from "../src/schemas/collections/workspace_membership.schema.ts";
import { Workspace } from "../src/schemas/collections/workspace.schema.ts";

const main = async (): Promise<void> => {
  const apply = process.argv.includes("--apply");
  await connectDB();
  try {
    const workspaces = await Workspace.find({ status: "active" }).lean().exec();
    const projects = await Project.find({ status: "active" }).lean().exec();
    const tasks = await Task.find({ status: "active", deleted_at: null }).lean().exec();
    const workspaceRows = await WorkspaceMembership.countDocuments({ status: "active" }).exec();

    if (apply) {
      await Promise.all([
        WorkspaceMember.deleteMany({}).exec(),
        ProjectMembership.deleteMany({}).exec(),
        TaskMember.deleteMany({}).exec(),
      ]);
      const memberships = await WorkspaceMembership.find({ status: "active" }).lean().exec();
      for (const membership of memberships) {
        await workspaceMemberController.syncWorkspaceMember({
          workspace_id: membership.workspace_id,
          member_id: membership.user_id,
          role_code: membership.role_code,
        });
      }
      for (const project of projects) {
        await projectMembershipController.syncProjectMembers({
          workspace_id: project.workspace_id,
          project_id: project.project_id,
          project_name: project.name,
        });
      }
      for (const task of tasks) {
        await taskMemberController.syncTaskMembers({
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
