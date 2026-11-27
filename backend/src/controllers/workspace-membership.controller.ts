import RestController from "@/helper/rest.controller.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace-membership.schema.ts";
import type { IWorkspaceMembership } from "@/schemas/types/workspace-membership.types.ts";

class WorkspaceMembershipController extends RestController<IWorkspaceMembership> {
  protected override readonly model = WorkspaceMembership;

  constructor() {
    super({ tableName: "workspace_membership", schema: "workspace_membership", lookupID: "user_id" });
  }
}

export default new WorkspaceMembershipController();
