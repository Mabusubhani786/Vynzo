import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { activeMember, nonDeletedTask, pendingInvitation } from "@/infrastructure/db/prisma-filters.ts";
import { getPrisma, isPrismaError, prismaRecord } from "@/infrastructure/db/prisma.ts";
import domainController from "./domain.controller.ts";
import workspaceController from "./workspace.controller.ts";
import { lockProjectForPrisma, prismaProjectAccess } from "./project-permissions.ts";
import { describeActivity, fallbackActivity, findActivity } from "./collaboration.activity.ts";
import { findMentionIds } from "./productivity.rules.ts";
import { Project } from "@/schemas/collections/project.schema.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { onProjectChange, prismaProjectTransaction, type NoticeIntent } from "@/shared/realtime/project-events.ts";
import { logger } from "@/shared/utils/logger.ts";

interface Notice {
  memberId: string;
  projectId: string;
  taskId: string;
  title: string;
  eventId: string;
}

export async function notifyMember(input: Notice): Promise<void> {
  const task = await domainController.getTask({ member_id: input.memberId, email: "" }, input.taskId)
    .catch((error: unknown) => {
      if (error instanceof AppError && [403, 404].includes(error.statusCode)) return null;
      throw error;
    });
  const prisma = getPrisma();
  if (!task || task.project_id !== input.projectId || !await prisma.member.findFirst({
    where: { member_id: input.memberId, ...activeMember }, select: { id: true },
  })) return;
  const project = await domainController.getProject({ member_id: input.memberId, email: "" }, input.projectId);
  const key = { member_id: input.memberId, event_id: input.eventId };
  const where = { member_id_event_id: key };
  try {
    await prisma.memberNotification.upsert({
      where,
      create: { ...key, kind: "task", notification_id: randomUUID(), project_id: input.projectId,
        workspace_id: project.workspace_id, task_id: input.taskId, title: input.title },
      update: {},
      select: { id: true },
    });
  } catch (error) {
    if (!isPrismaError(error, "P2002") || !await prisma.memberNotification.findUnique({ where, select: { id: true } })) {
      throw error;
    }
  }
}

export async function dispatchNotices(now = new Date(), eventId?: string) {
  const prisma = getPrisma();
  const due = { notice_next_at: { lte: now }, ...(eventId ? { event_id: eventId } : {}) };
  for (let i = 0; i < (eventId ? 1 : 20); i++) {
    const claim = randomUUID();
    const row = await prisma.projectEventOutbox.findFirst({ where: due, orderBy: { notice_next_at: "asc" } });
    if (!row) return;
    const lease = await prisma.projectEventOutbox.updateMany({
      where: { ...due, id: row.id },
      data: { notice_claim_id: claim, notice_next_at: new Date(now.getTime() + 120_000) },
    });
    if (!lease.count) continue;
    const { resourceId } = JSON.parse(row.payload) as { resourceId: string };
    const task = await prisma.task.findFirst({
      where: { task_id: resourceId, project_id: row.project_id, status: "active", ...nonDeletedTask },
      select: { id: true },
    });
    if (task) {
      for (const notice of JSON.parse(row.notice_payload ?? "[]") as NoticeIntent[]) {
        await notifyMember({ ...notice, projectId: row.project_id, taskId: resourceId, eventId: notice.dedupeKey ?? row.event_id });
      }
    }
    await prisma.projectEventOutbox.updateMany({
      where: { id: row.id, notice_claim_id: claim },
      data: { notice_payload: { unset: true }, notice_next_at: { unset: true }, notice_claim_id: { unset: true } },
    });
  }
}

export function installCollaborationEvents() {
  const run = (eventId?: string) => {
    void dispatchNotices(new Date(), eventId).catch(() => logger.error({ eventId }, "Unable to notify project members"));
  };
  const unsubscribe = onProjectChange((event) => {
    if (/^(task\.(created|updated|moved)|comment\.(created|updated))$/.test(event.type)) run(event.eventId);
  });
  const timer = setInterval(() => run(), 15_000);
  timer.unref();
  return () => { unsubscribe(); clearInterval(timer); };
}

async function writableCommentTask(tx: Prisma.TransactionClient, taskId: string, memberId: string) {
  const task = await tx.task.findFirst({
    where: { task_id: taskId, status: "active", ...nonDeletedTask },
    select: { project_id: true, team_id: true, reporter_id: true, assignee_id: true, title: true },
  });
  if (!task) throw new AppError(404, "not_found", "Task not found");
  const access = await prismaProjectAccess(tx, task.project_id, memberId);
  const team = access.project.team_ids.includes(task.team_id) && await tx.team.findFirst({
    where: { app_name: "vynzo", workspace_id: access.project.workspace_id, team_id: task.team_id, status: "active",
      OR: [{ project_id: task.project_id }, { project_id: null }, { project_id: { isSet: false } }],
      member_ids: { some: { member_id: memberId } } }, select: { id: true },
  });
  if (!team) throw new AppError(404, "not_found", "Task not found");
  if (!access.can_write) throw new AppError(403, "forbidden", "Insufficient permissions");
  await lockProjectForPrisma(tx, access.project.id);
  await tx.team.update({ where: { id: team.id }, data: { association_revision: { increment: 1 } } });
  return { task, project: access.project };
}

function commentMentions(content: string, actorId: string, commentId: string): NoticeIntent[] {
  return findMentionIds(content).filter((memberId) => memberId !== actorId)
    .map((memberId) => ({ memberId, title: "You were mentioned on a task", dedupeKey: `${commentId}:mention` }));
}

function isTaskActivity(type: string) {
  return type.startsWith("task.") || type.startsWith("comment.");
}

export const inboxPageSize = 100;

export const collaboration = {
  async comments(actor: Actor, taskId: string, before?: string) {
    await domainController.getTask(actor, taskId);
    return getPrisma().taskComment.findMany({
      where: { task_id: taskId, ...(before && { id: { lt: before } }) },
      orderBy: { id: "desc" },
      take: 50,
    });
  },

  async addComment(actor: Actor, taskId: string, content: string) {
    const commentId = randomUUID();
    return prismaProjectTransaction(async (tx, record) => {
      const { task, project } = await writableCommentTask(tx, taskId, actor.member_id);
      const created = await tx.taskComment.create({
        data: { comment_id: commentId, task_id: taskId, project_id: task.project_id,
          author_id: actor.member_id, author_name: actor.name || "Member", content },
      });
      const participants = [...new Set([task.reporter_id, task.assignee_id])].filter(
        (memberId): memberId is string => Boolean(memberId && memberId !== actor.member_id),
      );
      const mentions = commentMentions(content, actor.member_id, commentId);
      const mentioned = new Set(mentions.map(({ memberId }) => memberId));
      const notices = participants.filter((memberId) => !mentioned.has(memberId))
        .map((memberId) => ({ memberId, title: `New comment on ${task.title}` }));
      record(project.workspace_id, { projectId: task.project_id, type: "comment.created", resourceId: taskId, actorId: actor.member_id },
        [...notices, ...mentions]);
      return created;
    });
  },

  async changeComment(actor: Actor, taskId: string, commentId: string, content?: string) {
    const filter = { task_id: taskId, comment_id: commentId, author_id: actor.member_id };
    const result = await prismaProjectTransaction(async (tx, record) => {
      const { task, project } = await writableCommentTask(tx, taskId, actor.member_id);
      const changed = await prismaRecord(content === undefined
        ? tx.taskComment.delete({ where: filter })
        : tx.taskComment.update({ where: filter, data: { content } }), "Comment not found");
      record(project.workspace_id, { projectId: task.project_id, type: content === undefined ? "comment.deleted" : "comment.updated",
        resourceId: taskId, actorId: actor.member_id }, content === undefined ? [] : commentMentions(content, actor.member_id, commentId));
      return changed;
    });
    return content === undefined ? null : result;
  },

  async activity(actor: Actor, projectId: string, before?: string) {
    const access = await domainController.getProject(actor, projectId);
    const [project, teamIds] = await Promise.all([
      Project.findOne({ app_name: access.app_name, workspace_id: access.workspace_id, project_id: projectId, status: "active" })
        .lean().exec(),
      domainController.taskTeamIds(access, actor.member_id),
    ]);
    if (!project) throw new AppError(404, "not_found", "Project not found");
    const tasks = await getPrisma().task.findMany({
      where: { project_id: projectId, team_id: { in: teamIds } },
      select: { task_id: true },
    });
    const rows = await findActivity(projectId, tasks.map(({ task_id }) => task_id), before);
    if (!rows.length) return [];
    try {
      return await describeActivity(project, rows);
    } catch {
      logger.warn({ projectId }, "Unable to resolve activity labels");
      return fallbackActivity(rows);
    }
  },

  async notifications(actor: Actor, before?: string) {
    const prisma = getPrisma();
    const candidates = await prisma.memberNotification.findMany({
      where: { member_id: actor.member_id, ...(before && { id: { lt: before } }) },
      orderBy: { id: "desc" },
      take: inboxPageSize + 1,
    });
    const rows = candidates.slice(0, inboxPageSize);
    const next = candidates.length > inboxPageSize ? rows.at(-1)?.id : undefined;
    if (!rows.length) return { notices: [], next };
    const taskNotices = rows.filter((row) => row.kind === "task" || row.kind == null);
    const invitationNotices = rows.filter((row) => row.kind === "workspace_invitation" || row.kind === "team_invitation");
    const tasks = new Map(await Promise.all([...new Set(taskNotices.flatMap((row) => row.task_id ? [row.task_id] : []))]
      .map(async (id) => {
        try {
          return [id, (await domainController.getTask(actor, id)).project_id] as const;
        } catch (error) {
          if (error instanceof AppError && [403, 404].includes(error.statusCode)) return [id, null] as const;
          throw error;
        }
      })));
    const invites = new Map<string, { workspace_id: string; team_id: string | null; project_id: string | null }>();
    if (invitationNotices.length) {
      const recipient = await prisma.member.findFirst({
        where: { member_id: actor.member_id, ...activeMember }, select: { email: true },
      });
      if (recipient?.email) {
        const workspaces = await prisma.workspace.findMany({
          where: { workspace_id: { in: invitationNotices.map((row) => row.workspace_id) }, app_name: "vynzo", status: "active" },
          select: { workspace_id: true },
        });
        const pending = await prisma.invitation.findMany({
          where: {
            invitation_id: { in: invitationNotices.flatMap((row) => row.invitation_id ? [row.invitation_id] : []) },
            email: recipient.email, workspace_id: { in: workspaces.map(({ workspace_id }) => workspace_id) },
            app_name: "vynzo", ...pendingInvitation, expires_at: { gt: new Date() },
            OR: [{ team_id: null }, { team_id: { isSet: false } }, { invited_member_id: actor.member_id }],
          },
          select: { invitation_id: true, workspace_id: true, team_id: true, project_id: true },
        });
        const projectAccess = new Map<string, ReturnType<typeof domainController.getProject>>();
        for (const invitation of pending) {
          if (invitation.team_id) {
            const projectId = invitation.project_id;
            if (!projectId) continue;
            const access = projectAccess.get(projectId) ?? domainController.getProject(actor, projectId);
            projectAccess.set(projectId, access);
            try {
              if (!(await access).team_ids.includes(invitation.team_id)) continue;
            } catch (error) {
              if (error instanceof AppError && [403, 404].includes(error.statusCode)) continue;
              throw error;
            }
          }
          invites.set(invitation.invitation_id, invitation);
        }
      }
    }
    const notices = [];
    for (const row of rows) {
      const base = {
        id: row.id, notification_id: row.notification_id, member_id: row.member_id,
        event_id: row.event_id, workspace_id: row.workspace_id, title: row.title,
        read_at: row.read_at?.toISOString() ?? null,
        created_date: (row.created_date ?? new Date(Number.parseInt(row.id.slice(0, 8), 16) * 1000)).toISOString(),
        updated_date: row.updated_date?.toISOString(),
      };
      if (row.kind === "workspace_invitation" || row.kind === "team_invitation") {
        const invitation = row.invitation_id ? invites.get(row.invitation_id) : undefined;
        if (!row.invitation_id || invitation?.workspace_id !== row.workspace_id) continue;
        if (row.kind === "team_invitation" && invitation.team_id && invitation.project_id) {
          notices.push({ ...base, kind: "team_invitation" as const, invitation_id: row.invitation_id,
            project_id: invitation.project_id, team_id: invitation.team_id });
        } else if (row.kind === "workspace_invitation" && !invitation.team_id) {
          notices.push({ ...base, kind: "workspace_invitation" as const, invitation_id: row.invitation_id });
        }
      } else if ((row.kind === "task" || row.kind == null) && row.project_id && row.task_id
        && tasks.get(row.task_id) === row.project_id) {
        notices.push({ ...base, kind: "task" as const, project_id: row.project_id, task_id: row.task_id });
      }
    }
    return { notices, next };
  },

  async readNotification(actor: Actor, notificationId: string) {
    const { count } = await getPrisma().memberNotification.updateMany({
      where: { member_id: actor.member_id, notification_id: notificationId },
      data: { read_at: new Date() },
    });
    if (!count) throw new AppError(404, "not_found", "Notification not found");
    return null;
  },

  async dashboard(actor: Actor, now = new Date()) {
    const workspaces = await workspaceController.listWorkspaces(actor);
    const projects = (await Promise.all(workspaces.filter((workspace) => workspace.status === "active")
      .map((workspace) => domainController.listProjects(actor, workspace.workspace_id)))).flat();
    const projectIds = projects.map((project) => project.project_id);
    const prisma = getPrisma();
    const workflows = await prisma.project.findMany({
      where: { app_name: "vynzo", project_id: { in: projectIds }, status: "active" },
      select: { project_id: true, primary_board_id: true, primary_columns: true, additional_boards: true },
    });
    const repairedBoards = new Map(await Promise.all(workflows
      .filter((project) => !project.primary_board_id || !project.primary_columns?.length)
      .map(async ({ project_id }) => [project_id, await domainController.getBoard(actor, project_id)] as const)));
    const taskScopes = await Promise.all(projects.map(async (project) => ({
      project_id: project.project_id, team_id: { in: await domainController.taskTeamIds(project, actor.member_id) },
    })));
    const [tasks, activity] = await Promise.all([
      prisma.task.findMany({
        where: { app_name: "vynzo", AND: [{ OR: taskScopes }, nonDeletedTask], status: "active" },
        select: { task_id: true, project_id: true, board_id: true, title: true, column_id: true,
          team_id: true, assignee_id: true, due_date: true, updated_date: true, parent_task_id: true, id: true },
        orderBy: { updated_date: "desc" },
      }),
      prisma.projectActivity.findMany({
        where: { project_id: { in: projectIds } }, orderBy: { id: "desc" }, take: 10,
      }),
    ]);
    const statusBuckets = workflows.flatMap((project) => {
      const repaired = repairedBoards.get(project.project_id);
      const boards = [
        { board_id: repaired?.board.board_id ?? project.primary_board_id!, columns: repaired?.columns ?? project.primary_columns! },
        ...(project.additional_boards ?? []).filter((board) => !board.archived),
      ];
      return boards.flatMap((board) => board.columns.map((column) => ({
        project_id: project.project_id, board_id: board.board_id, column_id: column.column_id,
        name: column.name, completed: Boolean(column.is_done), count: 0,
      })));
    });
    const bucketKey = (entry: { project_id: string; board_id: string; column_id: string }) =>
      JSON.stringify([entry.project_id, entry.board_id, entry.column_id]);
    const buckets = new Map(statusBuckets.map((bucket) => [bucketKey(bucket), bucket]));
    const visibleTasks = tasks.flatMap((task) => {
      const bucket = buckets.get(bucketKey(task));
      return bucket ? [{ task, bucket }] : [];
    });
    const parentIds = new Set(visibleTasks.flatMap(({ task }) => task.parent_task_id ? [task.parent_task_id] : []));
    const leafTasks = visibleTasks.filter(({ task }) => !parentIds.has(task.task_id));
    const progress = new Map(projectIds.map((id) => [id, { total: 0, completed: 0, overdueCount: 0 }]));
    const dueDateCutoff = now.toISOString().slice(0, 10);
    const overdueTasks: typeof tasks = [];
    let completedCount = 0;
    for (const { task, bucket } of leafTasks) {
      const summary = progress.get(task.project_id)!;
      bucket.count += 1;
      summary.total += 1;
      if (bucket.completed) {
        summary.completed += 1;
        completedCount += 1;
      } else if (task.due_date && task.due_date.toISOString().slice(0, 10) < dueDateCutoff) {
        summary.overdueCount += 1;
        overdueTasks.push(task);
      }
    }
    const taskIds = new Set(tasks.map(({ task_id }) => task_id));
    return { workspaces, projects: projects.map((project) => {
      const repaired = repairedBoards.get(project.project_id);
      return { ...project, ...(repaired && { primary_board_id: repaired.board.board_id }), ...progress.get(project.project_id) };
    }),
      taskCount: leafTasks.length, completedCount, overdueCount: overdueTasks.length, dueDateCutoff, statusBuckets, activity,
      myTasks: leafTasks.filter(({ task }) => task.assignee_id === actor.member_id).slice(0, 20).map(({ task }) => task),
      overdueTasks: overdueTasks.slice(0, 20),
      recentTasks: visibleTasks.slice(0, 20).map(({ task }) => task) };
  },
};
