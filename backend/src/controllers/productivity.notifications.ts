import domainController from "@/controllers/domain.controller.ts";
import projectController from "@/controllers/project.controller.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import { Member } from "@/schemas/collections/member.schema.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace_membership.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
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
  const [workspace, memberships] = await Promise.all([
    Workspace.findOne({ workspace_id: project.workspace_id }).select("owner_member_id").lean().exec(),
    WorkspaceMembership.find({ workspace_id: project.workspace_id, status: "active" })
      .select("member_id").lean().exec(),
  ]);
  const candidates = memberships.map((membership) => membership.member_id);
  if (workspace) candidates.push(workspace.owner_member_id);
  const members = await Member.find({ member_id: { $in: candidates }, is_active: { $ne: false } })
    .select("member_id name member_name -_id").sort({ name: 1, member_id: 1 }).lean().exec();
  const permitted = project.visibility === "private"
    ? (await Promise.all(members.map(async (member) => await canReadProject(projectId, member.member_id) ? member : null)))
      .filter((member) => member !== null)
    : members;
  return permitted.map(({ member_id, name, member_name }) => ({ member_id, name: name ?? member_name ?? "Member" }));
}

export async function runDueReminders(notifyMember: NotifyMember, now = new Date()) {
  const day = 24 * 60 * 60 * 1000;
  const tasks = Task.find({
    status: "active",
    deleted_at: null,
    assignee_id: { $type: "string" },
    due_date: { $gte: new Date(now.getTime() - day), $lte: new Date(now.getTime() + day) },
  }).select("task_id project_id board_id column_id due_date assignee_id").lean().cursor();

  for await (const task of tasks) {
    if (!task.assignee_id || !task.due_date) continue;
    const [project, member] = await Promise.all([
      projectController.findProject(task.project_id),
      Member.exists({ member_id: task.assignee_id, is_active: { $ne: false } }),
    ]);
    if (!project || !member) continue;
    const columns = task.board_id === project.primary_board_id
      ? project.primary_columns
      : project.additional_boards?.find((board) => !board.archived && board.board_id === task.board_id)?.columns;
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
