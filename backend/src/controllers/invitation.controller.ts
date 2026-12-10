import type { Invitation as StoredInvitation, Prisma } from "@prisma/client";
import { pendingInvitation } from "@/infrastructure/db/prisma-filters.ts";
import { getPrisma, isPrismaError, prismaTransaction } from "@/infrastructure/db/prisma.ts";
import { AppError } from "@/shared/errors/index.ts";
import { recordWorkspaceActivity } from "@/shared/utils/workspace-activity.ts";
import type { InvitationRecord } from "@/schemas/types/invitation.types.ts";
import workspaceMembershipController from "./workspace_membership.controller.ts";

const workspaceInvitation = {
  OR: [{ team_id: null }, { team_id: { isSet: false } }],
} satisfies Prisma.InvitationWhereInput;

const unavailable = () => new AppError(409, "conflict", "Invitation is no longer available");

function toInvitation(doc: StoredInvitation): InvitationRecord {
  const { first_name, last_name, temp_password_hash, invited_by_name, created_date } = doc;
  return {
    invitation_id: doc.invitation_id,
    workspace_id: doc.workspace_id,
    email: doc.email,
    role_code: doc.role_code,
    token_hash: doc.token_hash,
    expires_at: doc.expires_at,
    revoked_at: doc.revoked_at,
    accepted_at: doc.accepted_at,
    invited_by: doc.invited_by,
    ...(first_name !== null && { first_name }),
    ...(last_name !== null && { last_name }),
    ...(temp_password_hash !== null && { temp_password_hash }),
    ...(invited_by_name !== null && { invited_by_name }),
    ...(created_date !== null && { created_date }),
  };
}

type MembershipAcceptance = {
  invitation_id: string;
  token_hash: string;
  workspace_id: string;
  member_id: string;
  role_code: string;
};

async function claimInvitation(tx: Prisma.TransactionClient, input: MembershipAcceptance) {
  const now = new Date();
  const { count } = await tx.invitation.updateMany({
    where: {
      ...pendingInvitation, invitation_id: input.invitation_id, workspace_id: input.workspace_id,
      token_hash: input.token_hash, expires_at: { gt: now },
    },
    data: { accepted_at: now },
  });
  return count === 1;
}

class InvitationController {
  async createInvitation(input: Omit<Prisma.InvitationCreateInput, "id" | "app_name">, tx: Prisma.TransactionClient) {
    return toInvitation(await tx.invitation.create({ data: input }));
  }

  async findActiveInvitationByEmail(workspace_id: string, email: string, tx: Prisma.TransactionClient) {
    const row = await tx.invitation.findFirst({
      where: { ...pendingInvitation, ...workspaceInvitation, workspace_id, email: email.toLowerCase() }, select: { id: true },
    });
    return row !== null;
  }

  async findInvitationByTokenHash(token_hash: string) {
    const doc = await getPrisma().invitation.findUnique({ where: { token_hash, ...workspaceInvitation } });
    return doc ? toInvitation(doc) : null;
  }

  async findInvitationById(invitation_id: string) {
    const doc = await getPrisma().invitation.findUnique({ where: { invitation_id, ...workspaceInvitation } });
    return doc ? toInvitation(doc) : null;
  }

  async revokeInvitation(invitation_id: string, tx: Prisma.TransactionClient) {
    const { count } = await tx.invitation.updateMany({
      where: { ...pendingInvitation, invitation_id }, data: { revoked_at: new Date() },
    });
    if (!count) throw unavailable();
  }

  async listInvitations(workspace_id: string) {
    const docs = await getPrisma().invitation.findMany({ where: { workspace_id, ...workspaceInvitation } });
    return docs.map(toInvitation);
  }

  async resendInvitation(input: {
    invitation_id: string;
    token_hash: string;
    temp_password_hash: string;
    expires_at: Date;
  }, tx: Prisma.TransactionClient) {
    const { invitation_id, ...data } = input;
    try {
      return toInvitation(await tx.invitation.update({ where: { ...pendingInvitation, invitation_id }, data }));
    } catch (error) {
      if (isPrismaError(error, "P2025")) return null;
      throw error;
    }
  }

  acceptInvitationAtomic(input: MembershipAcceptance) {
    return prismaTransaction(async (tx) => {
      if (!await claimInvitation(tx, input)) return false;
      await workspaceMembershipController.addMembershipInSession(tx, input);
      await recordWorkspaceActivity(input.workspace_id, input.member_id, "invitation.accepted", input.invitation_id, tx);
      return true;
    });
  }

  async activateInvitationAtomic(input: MembershipAcceptance & {
    member_id_value: string;
    email: string;
    first_name: string;
    last_name: string;
    role_id: string;
    role_name: string;
    passwordHash: string;
  }) {
    try {
      return await prismaTransaction(async (tx) => {
        if (!await claimInvitation(tx, input)) throw unavailable();
        await tx.member.create({
          data: {
            id: input.member_id,
            member_id: input.member_id_value,
            workspace_id: input.workspace_id,
            role_code: input.role_code,
            role_id: input.role_id,
            role_name: input.role_name,
            name: `${input.first_name} ${input.last_name}`.trim(),
            first_name: input.first_name,
            last_name: input.last_name,
            email: input.email,
            member_name: input.email,
            password: input.passwordHash,
            created_by: "Invitation",
            updated_by: "Invitation",
          },
        });
        await workspaceMembershipController.addMembershipInSession(tx, { ...input, member_id: input.member_id_value });
        await recordWorkspaceActivity(input.workspace_id, input.member_id_value, "invitation.accepted", input.invitation_id, tx);
        return true;
      });
    } catch (error) {
      if (isPrismaError(error, "P2002") && await getPrisma().member.findFirst({ where: { email: input.email }, select: { id: true } })) {
        throw new AppError(409, "conflict", "An account already exists. Sign in to accept the invitation.");
      }
      throw error;
    }
  }
}

export default new InvitationController();
