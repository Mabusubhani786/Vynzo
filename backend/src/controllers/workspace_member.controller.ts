import { getPrisma } from "@/infrastructure/db/prisma.ts";

class WorkspaceMemberController {
  public listWorkspacesForMember(memberId: string) {
    return getPrisma().workspaceMember.findMany({ where: { member_id: memberId } });
  }
}

export default new WorkspaceMemberController();
