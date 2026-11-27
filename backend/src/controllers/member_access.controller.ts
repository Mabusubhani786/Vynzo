import RestController from "@/helper/rest.controller.ts";
import projectMembershipController from "./project_membership.controller.ts";
import taskMemberController from "./task_member.controller.ts";
import workspaceMemberController from "./workspace_member.controller.ts";
import { WorkspaceMember } from "@/schemas/collections/workspace_member.schema.ts";
import type { IWorkspaceMember } from "@/schemas/types/workspace_member.types.ts";

class MemberAccessController extends RestController<IWorkspaceMember, Partial<IWorkspaceMember>> {
  protected override readonly model = WorkspaceMember;

  constructor() {
    super({
      tableName: "workspace_member",
      schema: "workspace_member",
      lookupID: "member_id",
    });
  }

  listWorkspaces(memberId: string) {
    return workspaceMemberController.listWorkspacesForMember(memberId);
  }

  listProjects(memberId: string, workspaceId: string) {
    return projectMembershipController.listProjectsForMember(memberId, workspaceId);
  }

  listTasks(memberId: string, projectId: string) {
    return taskMemberController.listTasksForMember(memberId, projectId);
  }
}

export default new MemberAccessController();
