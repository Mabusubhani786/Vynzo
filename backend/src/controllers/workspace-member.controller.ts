import RestController from "@/helper/rest.controller.ts";
import { WorkspaceMember } from "@/schemas/collections/workspace-member.schema.ts";
import type { IWorkspaceMember } from "@/schemas/types/workspace-member.types.ts";

class WorkspaceMemberController extends RestController<IWorkspaceMember> {
  protected override readonly model = WorkspaceMember;

  constructor() {
    super({
      tableName: "workspace_member",
      schema: "workspace_member",
      lookupID: "member_id",
    });
  }
}

export default new WorkspaceMemberController();
