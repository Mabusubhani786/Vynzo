import { randomBytes, randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { getEnv } from "@/config/env.ts";
import { activeMember, pendingInvitation } from "@/infrastructure/db/prisma-filters.ts";
import { getPrisma, prismaTransaction } from "@/infrastructure/db/prisma.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import { hashToken } from "@/shared/auth/token.ts";
import { AppError } from "@/shared/errors/index.ts";
import { prismaProjectTransaction } from "@/shared/realtime/project-events.ts";
import { lockProjectForPrisma, prismaProjectAccess } from "./project-permissions.ts";

const missing = () => new AppError(404, "not_found", "Team invitation unavailable");

async function projectTeam(tx: Prisma.TransactionClient, projectId: string, teamId: string, memberId: string) {
  const access = await prismaProjectAccess(tx, projectId, memberId);
  if (!access.project.team_ids.includes(teamId)) throw missing();
  const team = await tx.team.findFirst({
    where: { app_name: "vynzo", workspace_id: access.project.workspace_id, team_id: teamId, status: "active",
      OR: [{ project_id: projectId }, { project_id: null }, { project_id: { isSet: false } }] },
  });
  if (!team) throw missing();
  if (!team.project_id && await tx.project.findFirst({
    where: { app_name: "vynzo", workspace_id: access.project.workspace_id, project_id: { not: projectId }, team_ids: { has: teamId } },
    select: { id: true },
  })) throw new AppError(409, "conflict", "Shared legacy teams cannot accept project invitations");
  return { ...access, team };
}

async function manageableTeam(tx: Prisma.TransactionClient, projectId: string, teamId: string, actor: Actor) {
  const access = await projectTeam(tx, projectId, teamId, actor.member_id);
  if (!access.can_manage && !access.team.member_ids.some((member) => member.member_id === actor.member_id && member.role === "TEAM_LEAD")) {
    throw new AppError(403, "forbidden", "Project manager or team lead required");
  }
  return access;
}

export const teamInvitations = {
  async list(actor: Actor, projectId: string, teamId: string) {
    const db = getPrisma();
    const { project } = await manageableTeam(db, projectId, teamId, actor);
    const pending = await db.invitation.findMany({
      where: { app_name: "vynzo", workspace_id: project.workspace_id, project_id: projectId, team_id: teamId,
        ...pendingInvitation, expires_at: { gt: new Date() } },
      select: { invitation_id: true, invited_member_id: true, email: true, expires_at: true },
      orderBy: { expires_at: "asc" },
    });
    if (project.visibility !== "private") return { pending };
    const [workspace, admins, grants] = await Promise.all([
      db.workspace.findUnique({ where: { app_name_workspace_id: { app_name: "vynzo", workspace_id: project.workspace_id } },
        select: { owner_member_id: true } }),
      db.workspaceMembership.findMany({
        where: { app_name: "vynzo", workspace_id: project.workspace_id, status: "active", role_code: { in: ["ADMIN", "OWNER"] } },
        select: { member_id: true },
      }),
      db.projectMembership.findMany({
        where: { app_name: "vynzo", workspace_id: project.workspace_id, project_id: projectId, status: "active", explicit_access: true },
        select: { member_id: true },
      }),
    ]);
    const eligible_member_ids = [...new Set([project.owner_member_id, ...(workspace ? [workspace.owner_member_id] : []),
      ...admins.map(({ member_id }) => member_id), ...grants.map(({ member_id }) => member_id)])];
    return { pending, eligible_member_ids };
  },

  async create(actor: Actor, projectId: string, teamId: string, memberId: string) {
    return prismaTransaction(async (tx) => {
      const { project, team } = await manageableTeam(tx, projectId, teamId, actor);
      await lockProjectForPrisma(tx, project.id);
      await tx.team.update({ where: { id: team.id }, data: { project_id: projectId, association_revision: { increment: 1 } } });
      if (team.member_ids.some((member) => member.member_id === memberId)) {
        throw new AppError(409, "conflict", "This member already belongs to the team");
      }
      try {
        await prismaProjectAccess(tx, projectId, memberId);
      } catch (error) {
        if (error instanceof AppError && error.statusCode === 404) {
          throw new AppError(422, "validation_error", "Invite a member who already has access to this project");
        }
        throw error;
      }
      const member = await tx.member.findFirst({
        where: { app_name: "vynzo", member_id: memberId, ...activeMember }, select: { email: true },
      });
      if (!member?.email) throw new AppError(422, "validation_error", "Invite an active project member with an email address");
      const expires_at = new Date(Date.now() + getEnv().INVITATION_TTL_SECONDS * 1000);
      const scope = { app_name: "vynzo", project_id: projectId, team_id: teamId, workspace_id: project.workspace_id, invited_member_id: memberId };
      if (await tx.invitation.findFirst({ where: { ...scope, ...pendingInvitation, expires_at: { gt: new Date() } }, select: { id: true } })) {
        throw new AppError(409, "conflict", "This member already has a pending team invitation");
      }
      const invitation_id = randomUUID();
      await tx.invitation.create({
        data: { ...scope, invitation_id, expires_at, email: member.email.trim().toLowerCase(), role_code: "TEAM_MEMBER",
          invited_by: actor.member_id, token_hash: hashToken(randomBytes(32).toString("base64url")) },
      });
      await tx.memberNotification.create({
        data: { kind: "team_invitation", member_id: memberId, event_id: `invitation:${invitation_id}`,
          notification_id: randomUUID(), workspace_id: project.workspace_id, project_id: projectId,
          invitation_id, title: `You're invited to join ${team.name}` },
      });
      return { invitation_id, expires_at };
    });
  },

  async revoke(actor: Actor, projectId: string, teamId: string, invitationId: string) {
    await prismaTransaction(async (tx) => {
      const { project } = await manageableTeam(tx, projectId, teamId, actor);
      const { count } = await tx.invitation.updateMany({
        where: { app_name: "vynzo", workspace_id: project.workspace_id, project_id: projectId, team_id: teamId,
          invitation_id: invitationId, ...pendingInvitation },
        data: { revoked_at: new Date() },
      });
      if (!count) throw missing();
    });
  },

  async accept(actor: Actor, invitationId: string) {
    return prismaProjectTransaction(async (tx, record) => {
      const now = new Date();
      const where = { app_name: "vynzo", invitation_id: invitationId, invited_member_id: actor.member_id,
        email: actor.email.trim().toLowerCase(), ...pendingInvitation, expires_at: { gt: now } };
      const invitation = await tx.invitation.findFirst({ where });
      if (!invitation?.project_id || !invitation.team_id) throw missing();
      const projectId = invitation.project_id;
      const teamId = invitation.team_id;
      const { team, project } = await projectTeam(tx, projectId, teamId, actor.member_id);
      if (project.workspace_id !== invitation.workspace_id) throw missing();
      await lockProjectForPrisma(tx, project.id);
      const { count } = await tx.invitation.updateMany({ where, data: { accepted_at: now } });
      if (count !== 1) throw missing();
      if (!team.member_ids.some((member) => member.member_id === actor.member_id)) {
        await tx.team.update({
          where: { id: team.id },
          data: { member_ids: { push: { member_id: actor.member_id, role: "TEAM_MEMBER" } }, association_revision: { increment: 1 } },
        });
        record(project.workspace_id, { projectId, type: "team.membership.changed", resourceId: teamId, actorId: actor.member_id });
      }
      return { workspace_id: project.workspace_id, project_id: projectId, team_id: teamId };
    });
  },
};
