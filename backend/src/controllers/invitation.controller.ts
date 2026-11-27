import RestController from "@/helper/rest.controller.ts";
import { Invitation } from "@/schemas/collections/invitation.schema.ts";
import type { IInvitation } from "@/schemas/types/invitation.types.ts";

class InvitationController extends RestController<IInvitation> {
  protected override readonly model = Invitation;

  constructor() {
    super({ tableName: "invitation", schema: "invitation", lookupID: "invitation_id" });
  }
}

export default new InvitationController();
