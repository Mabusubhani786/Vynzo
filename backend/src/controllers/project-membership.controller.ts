import RestController from "@/helper/rest.controller.ts";
import { ProjectMembership } from "@/schemas/collections/project-membership.schema.ts";
import type { IProjectMembership } from "@/schemas/types/project-membership.types.ts";

class ProjectMembershipController extends RestController<IProjectMembership> {
  protected override readonly model = ProjectMembership;

  constructor() {
    super({
      tableName: "project_membership",
      schema: "project_membership",
      lookupID: "member_id",
    });
  }
}

export default new ProjectMembershipController();
