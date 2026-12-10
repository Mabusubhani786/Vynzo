import type { Prisma } from "@prisma/client";
import { getPrisma, prismaTransaction } from "@/infrastructure/db/prisma.ts";
import type {
  MembershipRecord,
} from "@/schemas/types/workspace_membership.types.ts";

interface RawMembership {
  workspace_id: string;
  member_id: string;
  role_code: string;
  status: "active" | "removed";
}

class WorkspaceMembershipController {
  private toMembership(doc: RawMembership): MembershipRecord {
    return {
      workspace_id: doc.workspace_id,
      member_id: doc.member_id,
      role_code: doc.role_code,
      status: doc.status,
    };
  }

  public async addMembership(input: {
    workspace_id: string;
    member_id: string;
    role_code: string;
  }): Promise<void> {
    await prismaTransaction((tx) => this.addMembershipInSession(tx, input));
  }

  public async listMembers(workspace_id: string): Promise<MembershipRecord[]> {
    const docs = await getPrisma().workspaceMembership.findMany({ where: { workspace_id, status: "active" } });
    return docs.map((doc) => this.toMembership({ ...doc, status: "active" }));
  }

  public async hasActiveMembership(workspace_id: string, member_id: string): Promise<boolean> {
    return Boolean(await getPrisma().workspaceMembership.findFirst({
      where: { workspace_id, member_id, status: "active" }, select: { id: true },
    }));
  }

  public async addMembershipInSession(
    tx: Prisma.TransactionClient,
    input: { workspace_id: string; member_id: string; role_code: string },
  ): Promise<void> {
    const { workspace_id, role_code } = input;
    const member = await tx.member.findFirst({
      where: { OR: [{ member_id: input.member_id },
        ...(/^[0-9a-f]{24}$/i.test(input.member_id) ? [{ id: input.member_id }] : [])] },
      select: { member_id: true, name: true, member_name: true, email: true },
    });
    const member_id = member?.member_id ?? input.member_id;
    const key = { app_name: "vynzo", workspace_id, member_id };
    const where = { app_name_workspace_id_member_id: key };
    const previous = await tx.workspaceMembership.findUnique({ where, select: { status: true } });
    await tx.workspaceMembership.upsert({ where, create: { ...key, role_code }, update: { role_code, status: "active" } });
    const workspace = await tx.workspace.findFirst({ where: { workspace_id }, select: { id: true, name: true } });
    if (!workspace) return;
    if (previous?.status !== "active") {
      await tx.workspace.update({ where: { id: workspace.id }, data: { total_members: { increment: 1 } } });
    }
    const data = { workspace_name: workspace.name, member_name: member?.name ?? member?.member_name ?? member?.email ?? "Unknown", role_code };
    await tx.workspaceMember.upsert({
      where: { member_id_workspace_id: { member_id, workspace_id } },
      create: { member_id, workspace_id, ...data },
      update: data,
    });
  }
}

export default new WorkspaceMembershipController();
