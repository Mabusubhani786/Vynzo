import mongoose, { type Model } from "mongoose";
import type { IProjectMembership } from "@/schemas/types/project-membership.types.ts";
import { collectionOptions } from "./collection-options.ts";
import { resolveMembers } from "./user.schema.ts";
import { Workspace } from "./workspace.schema.ts";
import { WorkspaceMembership } from "./workspace-membership.schema.ts";

export const projectMembershipSchema = new mongoose.Schema<IProjectMembership>(
  {
    app_name: { type: String, required: true, default: "vynzo" },
    workspace_id: { type: String, required: true },
    workspace_name: { type: String, required: true },
    project_id: { type: String, required: true },
    project_name: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    role_code: { type: String, required: true },
    status: { type: String, enum: ["active", "removed"], default: "active" },
  },
  { ...collectionOptions, collection: "project_membership" },
);

projectMembershipSchema.index(
  { app_name: 1, workspace_id: 1, project_id: 1, member_id: 1 },
  { unique: true },
);
projectMembershipSchema.index({ project_id: 1, status: 1 });
projectMembershipSchema.index({ member_id: 1, workspace_id: 1 });

export const ProjectMembership: Model<IProjectMembership> =
  (mongoose.models.ProjectMembership as Model<IProjectMembership>) ||
  mongoose.model<IProjectMembership>("ProjectMembership", projectMembershipSchema);

export const syncProjectMembers = async (input: {
  workspace_id: string;
  project_id: string;
  project_name: string;
}): Promise<void> => {
  const memberships = await WorkspaceMembership.find({
    workspace_id: input.workspace_id,
    status: "active",
  })
    .select("user_id role_code")
    .lean()
    .exec();
  if (memberships.length === 0) return;
  const workspace = await Workspace.findOne({ workspace_id: input.workspace_id })
    .select("name")
    .lean()
    .exec();
  if (!workspace) return;
  const members = await resolveMembers(
    memberships.map((membership) => membership.user_id),
    undefined,
  );
  for (const membership of memberships) {
    const member = members.get(membership.user_id);
    if (!member) continue;
    await ProjectMembership.updateOne(
      {
        app_name: "vynzo",
        workspace_id: input.workspace_id,
        project_id: input.project_id,
        member_id: member.id,
      },
      {
        $set: {
          workspace_id: input.workspace_id,
          workspace_name: workspace.name,
          project_id: input.project_id,
          project_name: input.project_name,
          member_id: member.id,
          member_name: member.name,
          role_code: membership.role_code,
          status: "active",
        },
      },
      { upsert: true },
    ).exec();
  }
};

export const listProjectsForMember = (memberId: string, workspaceId: string) =>
  ProjectMembership.find({
    member_id: memberId,
    workspace_id: workspaceId,
    status: "active",
  })
    .lean()
    .exec() as Promise<Array<Record<string, unknown>>>;
