import domainController from "@/controllers/domain.controller.ts";
import { activeMember, nonDeletedTask } from "@/infrastructure/db/prisma-filters.ts";
import { getPrisma } from "@/infrastructure/db/prisma.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { logger } from "@/shared/utils/logger.ts";

type NotifyMember = (input: {
  memberId: string;
  projectId: string;
  taskId: string;
  title: string;
  eventId: string;
}) => Promise<unknown>;

async function canReadProject(projectId: string, memberId: string) {
  try {
    await domainController.getProject({ member_id: memberId, email: "" }, projectId);
    return true;
  } catch (cause) {
    if (cause instanceof AppError && (cause.statusCode === 403 || cause.statusCode === 404)) return false;
    throw cause;
  }
}

export async function listMentionableMembers(actor: Actor, projectId: string) {
  const project = await domainController.getProject(actor, projectId);
  const prisma = getPrisma();
  const [workspace, memberships] = await Promise.all([
    prisma.workspace.findFirst({ where: { workspace_id: project.workspace_id }, select: { owner_member_id: true } }),
    prisma.workspaceMembership.findMany({
      where: { workspace_id: project.workspace_id, status: "active" }, select: { member_id: true },
    }),
  ]);
  const candidates = memberships.map((membership) => membership.member_id);
  if (workspace) candidates.push(workspace.owner_member_id);
  const members = await prisma.member.findMany({
    where: { member_id: { in: candidates }, ...activeMember },
    select: { member_id: true, name: true, member_name: true },
    orderBy: [{ name: "asc" }, { member_id: "asc" }],
  });
  const permitted = project.visibility === "private"
    ? (await Promise.all(members.map(async (member) => await canReadProject(projectId, member.member_id) ? member : null)))
      .filter((member) => member !== null)
    : members;
  return permitted.map(({ member_id, name, member_name }) => ({ member_id, name: name ?? member_name ?? "Member" }));
}

export async function runDueReminders(notifyMember: NotifyMember, now = new Date()) {
  const day = 24 * 60 * 60 * 1000;
  const prisma = getPrisma();
  const due_date = { gte: new Date(now.getTime() - day), lte: new Date(now.getTime() + day) };
  let after: string | undefined;
  do {
    const tasks = await prisma.task.findMany({
      where: {
        status: "active", ...nonDeletedTask, due_date, assignee_id: { not: null },
        ...(after && { id: { gt: after } }),
      },
      select: { id: true, task_id: true, project_id: true, board_id: true, column_id: true, due_date: true, assignee_id: true },
      orderBy: { id: "asc" },
      take: 200,
    });
    for (const task of tasks) {
      if (!task.assignee_id || !task.due_date) continue;
      const [project, member] = await Promise.all([
        prisma.project.findFirst({
          where: { project_id: task.project_id },
          select: { primary_board_id: true, primary_columns: true, additional_boards: true },
        }),
        prisma.member.findFirst({ where: { member_id: task.assignee_id, ...activeMember }, select: { id: true } }),
      ]);
      if (!project || !member) continue;
      const columns = task.board_id === project.primary_board_id
        ? project.primary_columns
        : project.additional_boards.find((board) => !board.archived && board.board_id === task.board_id)?.columns;
      if (columns?.find((column) => column.column_id === task.column_id)?.is_done) continue;
      if (!await canReadProject(task.project_id, task.assignee_id)) continue;
      const dueDate = task.due_date.toISOString().slice(0, 10);
      await notifyMember({
        memberId: task.assignee_id,
        projectId: task.project_id,
        taskId: task.task_id,
        title: `Task due ${dueDate}`,
        eventId: `${task.task_id}:due:${dueDate}`,
      });
    }
    after = tasks.length === 200 ? tasks.at(-1)?.id : undefined;
  } while (after);
}

export function startDueReminders(notifyMember: NotifyMember) {
  let active = false;
  function tick() {
    if (active) return;
    active = true;
    void runDueReminders(notifyMember).catch((cause: unknown) => {
      logger.error({ name: cause instanceof Error ? cause.name : "Unknown" }, "Due reminder pass failed");
    }).finally(() => { active = false; });
  }
  tick();
  const timer = setInterval(tick, 5 * 60 * 1000);
  timer.unref();
  return () => clearInterval(timer);
}
