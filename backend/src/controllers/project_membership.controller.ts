import RestController from "@/helper/rest.controller.ts";
import type { ClientSession } from "mongoose";
import { ProjectMembership } from "@/schemas/collections/project_membership.schema.ts";
import type { IProjectMembership } from "@/schemas/types/project_membership.types.ts";
import identityController from "./identity.controller.ts";
import workspaceController from "./workspace.controller.ts";
import workspaceMembershipController from "./workspace_membership.controller.ts";

class ProjectMembershipController extends RestController<IProjectMembership> {
  protected override readonly model = ProjectMembership;

  constructor() {
    super({
      tableName: "project_membership",
      schema: "project_membership",
      lookupID: "member_id",
    });
  }

  async syncProjectMembers(input: {
    workspace_id: string;
    project_id: string;
    project_name: string;
  }, session?: ClientSession): Promise<void> {
    const memberships = await workspaceMembershipController.listMembers(
      input.workspace_id,
    );
    if (memberships.length === 0) return;
    const workspace = await workspaceController.findWorkspaceById(
      input.workspace_id,
      "vynzo",
    );
    if (!workspace) return;
    const members = await identityController.resolveMembers(
      memberships.map((membership) => membership.member_id),
      session,
    );
    for (const membership of memberships) {
      const member = members.get(membership.member_id);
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
          },
          $setOnInsert: {
            role_code: membership.role_code,
            status: "active",
          },
        },
        { upsert: true, ...(session ? { session } : {}) },
      ).exec();
    }
  }

  listProjectsForMember(memberId: string, workspaceId: string) {
    return ProjectMembership.find({
      member_id: memberId,
      workspace_id: workspaceId,
      status: "active",
    })
      .lean()
      .exec() as Promise<Array<Record<string, unknown>>>;
  }
}

export default new ProjectMembershipController();
