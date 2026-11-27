import RestController from "@/helper/rest.controller.ts";
import { listProjectsForMember } from "@/schemas/collections/project-membership.schema.ts";
import { listTasksForMember } from "@/schemas/collections/task-member.schema.ts";
import {
  listWorkspacesForMember,
  WorkspaceMember,
} from "@/schemas/collections/workspace-member.schema.ts";
import type { IWorkspaceMember } from "@/schemas/types/workspace-member.types.ts";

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
    return listWorkspacesForMember(memberId);
  }

  listProjects(memberId: string, workspaceId: string) {
    return listProjectsForMember(memberId, workspaceId);
  }

  listTasks(memberId: string, projectId: string) {
    return listTasksForMember(memberId, projectId);
  }
}

export default new MemberAccessController();
