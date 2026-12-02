import domainController from "@/controllers/domain.controller.ts";
import projectController from "@/controllers/project.controller.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import { User } from "@/schemas/collections/user.schema.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace_membership.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import type { Actor } from "@/schemas/types/user.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { logger } from "@/shared/utils/logger.ts";
import { findMentionIds } from "./productivity.rules.ts";

type NotifyUser = (input: {
  userId: string;
  projectId: string;
  taskId: string;
  title: string;
  eventId: string;
}) => Promise<unknown>;

async function canReadProject(projectId: string, userId: string) {
  try {
    await domainController.getProject({ user_id: userId, email: "" }, projectId);
    return true;
  } catch (cause) {
    if (cause instanceof AppError && (cause.statusCode === 403 || cause.statusCode === 404)) return false;
    throw cause;
  }
}

export async function listMentionableMembers(actor: Actor, projectId: string) {
  const project = await domainController.getProject(actor, projectId);
  const [workspace, memberships] = await Promise.all([
    Workspace.findOne({ workspace_id: project.workspace_id }).select("owner_user_id").lean().exec(),
    WorkspaceMembership.find({ workspace_id: project.workspace_id, status: "active" })
      .select("user_id").lean().exec(),
  ]);
  const candidates = memberships.map((membership) => membership.user_id);
  if (workspace) candidates.push(workspace.owner_user_id);
  const users = await User.find({ user_id: { $in: candidates }, is_active: { $ne: false } })
    .select("user_id name user_name -_id").sort({ name: 1, user_id: 1 }).lean().exec();
  const permitted = project.visibility === "private"
    ? (await Promise.all(users.map(async (user) => await canReadProject(projectId, user.user_id) ? user : null)))
      .filter((member) => member !== null)
    : users;
  return permitted.map(({ user_id, name, user_name }) => ({ user_id, name: name ?? user_name ?? "Member" }));
}

export async function notifyProjectMentions({ actorId, projectId, taskId, content, eventId }: {
  actorId: string;
  projectId: string;
  taskId: string;
  content: string;
  eventId: string;
}, notifyUser: NotifyUser) {
  const ids = findMentionIds(content).filter((id) => id !== actorId);
  if (ids.length === 0) return;
  const users = await User.find({ user_id: { $in: ids }, is_active: { $ne: false } })
    .select("user_id -_id").lean().exec();
  for (const { user_id } of users) {
    if (!await canReadProject(projectId, user_id)) continue;
    await notifyUser({ userId: user_id, projectId, taskId, title: "You were mentioned on a task", eventId: `${eventId}:mention` });
  }
}

export async function runDueReminders(notifyUser: NotifyUser, now = new Date()) {
  const day = 24 * 60 * 60 * 1000;
  const tasks = Task.find({
    status: "active",
    deleted_at: null,
    assignee_id: { $type: "string" },
    due_date: { $gte: new Date(now.getTime() - day), $lte: new Date(now.getTime() + day) },
  }).select("task_id project_id board_id column_id due_date assignee_id").lean().cursor();

  for await (const task of tasks) {
    if (!task.assignee_id || !task.due_date) continue;
    const [project, user] = await Promise.all([
      projectController.findProject(task.project_id),
      User.exists({ user_id: task.assignee_id, is_active: { $ne: false } }),
    ]);
    if (!project || !user) continue;
    const columns = task.board_id === project.primary_board_id
      ? project.primary_columns
      : project.additional_boards?.find((board) => !board.archived && board.board_id === task.board_id)?.columns;
    if (columns?.find((column) => column.column_id === task.column_id)?.is_done) continue;
    if (!await canReadProject(task.project_id, task.assignee_id)) continue;
    const dueDate = task.due_date.toISOString().slice(0, 10);
    await notifyUser({
      userId: task.assignee_id,
      projectId: task.project_id,
      taskId: task.task_id,
      title: `Task due ${dueDate}`,
      eventId: `${task.task_id}:due:${dueDate}`,
    });
  }
}

export function startDueReminders(notifyUser: NotifyUser) {
  let active = false;
  function tick() {
    if (active) return;
    active = true;
    void runDueReminders(notifyUser).catch((cause: unknown) => {
      logger.error({ name: cause instanceof Error ? cause.name : "Unknown" }, "Due reminder pass failed");
    }).finally(() => { active = false; });
  }
  tick();
  const timer = setInterval(tick, 5 * 60 * 1000);
  timer.unref();
  return () => clearInterval(timer);
}
