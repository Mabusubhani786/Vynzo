import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import domainController from "./domain.controller.ts";
import workspaceController from "./workspace.controller.ts";
import { describeActivity, fallbackActivity, findActivity } from "./collaboration.activity.ts";
import { findMentionIds } from "./productivity.rules.ts";
import { ProjectEventOutbox } from "@/schemas/collections/integration.schema.ts";
import { TaskComment, ProjectActivity, MemberNotification } from "@/schemas/collections/collaboration.schema.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import { Project } from "@/schemas/collections/project.schema.ts";
import { Invitation } from "@/schemas/collections/invitation.schema.ts";
import { Member } from "@/schemas/collections/member.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { onProjectChange, projectTransaction, type NoticeIntent } from "@/shared/realtime/project-events.ts";
import { logger } from "@/shared/utils/logger.ts";

interface Notice {
  memberId: string;
  projectId: string;
  taskId: string;
  title: string;
  eventId: string;
}

async function activeTask(taskId: string) {
  const task = await domainController.findTask(taskId);
  if (!task || task.deleted_at) throw new AppError(404, "not_found", "Task not found");
  return task;
}

export async function notifyMember(input: Notice): Promise<void> {
  const project = await domainController.getProject({ member_id: input.memberId, email: "" }, input.projectId)
    .catch((error: unknown) => {
      if (error instanceof AppError && [403, 404].includes(error.statusCode)) return null;
      throw error;
    });
  if (!project || !await Member.exists({ member_id: input.memberId, is_active: { $ne: false } })) return;
  await MemberNotification.updateOne(
    { member_id: input.memberId, event_id: input.eventId },
    { $setOnInsert: { kind: "task", notification_id: randomUUID(), project_id: input.projectId, workspace_id: project.workspace_id,
      task_id: input.taskId, title: input.title } },
    { upsert: true },
  ).exec();
}

export async function dispatchNotices(now = new Date(), eventId?: string) {
  for (let i = 0; i < (eventId ? 1 : 20); i++) {
    const claim = randomUUID();
    const row = await ProjectEventOutbox.findOneAndUpdate(
      { notice_next_at: { $lte: now }, ...(eventId ? { event_id: eventId } : {}) },
      { $set: { notice_claim_id: claim, notice_next_at: new Date(now.getTime() + 120_000) } },
      { sort: { notice_next_at: 1 }, returnDocument: "after" },
    ).lean().exec();
    if (!row) return;
    const { resourceId } = JSON.parse(row.payload) as { resourceId: string };
    const task = await Task.exists({ task_id: resourceId, project_id: row.project_id, status: "active", deleted_at: null });
    if (task) {
      for (const notice of JSON.parse(row.notice_payload ?? "[]") as NoticeIntent[]) {
        await notifyMember({ ...notice, projectId: row.project_id, taskId: resourceId, eventId: notice.dedupeKey ?? row.event_id });
      }
    }
    await ProjectEventOutbox.updateOne({ _id: row._id, notice_claim_id: claim },
      { $unset: { notice_payload: "", notice_next_at: "", notice_claim_id: "" } }).exec();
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

function commentMentions(content: string, actorId: string, commentId: string): NoticeIntent[] {
  return findMentionIds(content).filter((memberId) => memberId !== actorId)
    .map((memberId) => ({ memberId, title: "You were mentioned on a task", dedupeKey: `${commentId}:mention` }));
}

export const inboxPageSize = 100;

export const collaboration = {
  async comments(actor: Actor, taskId: string, before?: string) {
    const task = await activeTask(taskId);
    await domainController.getProject(actor, task.project_id);
    return TaskComment.find({ task_id: taskId, ...(before && { _id: { $lt: new mongoose.Types.ObjectId(before) } }) })
      .sort({ _id: -1 }).limit(50).lean().exec();
  },

  async addComment(actor: Actor, taskId: string, content: string) {
    const commentId = randomUUID();
    const comment = await projectTransaction(async (session, record) => {
      const { task, project } = await domainController.taskInTransaction(actor, taskId, session);
      const [created] = await TaskComment.create([{ comment_id: commentId, task_id: taskId, project_id: task.project_id,
        author_id: actor.member_id, author_name: actor.name || "Member", content }], { session });
      const participants = [...new Set([task.reporter_id, task.assignee_id])].filter(
        (memberId): memberId is string => Boolean(memberId && memberId !== actor.member_id),
      );
      const mentions = commentMentions(content, actor.member_id, commentId);
      const mentioned = new Set(mentions.map(({ memberId }) => memberId));
      const notices = participants.filter((memberId) => !mentioned.has(memberId))
        .map((memberId) => ({ memberId, title: `New comment on ${task.title}` }));
      record(project.workspace_id, { projectId: task.project_id, type: "comment.created", resourceId: taskId, actorId: actor.member_id },
        [...notices, ...mentions]);
      return created!;
    });
    return comment.toObject();
  },

  async changeComment(actor: Actor, taskId: string, commentId: string, content?: string) {
    const filter = { task_id: taskId, comment_id: commentId, author_id: actor.member_id };
    const result = await projectTransaction(async (session, record) => {
      const { task, project } = await domainController.taskInTransaction(actor, taskId, session);
      const changed = content === undefined
        ? await TaskComment.findOneAndDelete(filter, { session }).lean().exec()
        : await TaskComment.findOneAndUpdate(filter, { $set: { content } }, { returnDocument: "after", session }).lean().exec();
      if (!changed) throw new AppError(404, "not_found", "Comment not found");
      record(project.workspace_id, { projectId: task.project_id, type: content === undefined ? "comment.deleted" : "comment.updated",
        resourceId: taskId, actorId: actor.member_id }, content === undefined ? [] : commentMentions(content, actor.member_id, commentId));
      return changed;
    });
    return content === undefined ? null : result;
  },

  async activity(actor: Actor, projectId: string, before?: string) {
    const access = await domainController.getProject(actor, projectId);
    const [project, rows] = await Promise.all([
      Project.findOne({ app_name: access.app_name, workspace_id: access.workspace_id, project_id: projectId, status: "active" })
        .lean().exec(),
      findActivity(projectId, before ? new mongoose.Types.ObjectId(before) : undefined),
    ]);
    if (!project) throw new AppError(404, "not_found", "Project not found");
    if (!rows.length) return [];
    try {
      return await describeActivity(project, rows);
    } catch {
      logger.warn({ projectId }, "Unable to resolve activity labels");
      return fallbackActivity(rows);
    }
  },

  async notifications(actor: Actor, before?: string) {
    const candidates = await MemberNotification.find({
      member_id: actor.member_id,
      ...(before && { _id: { $lt: new mongoose.Types.ObjectId(before) } }),
    }).sort({ _id: -1 }).limit(inboxPageSize + 1).lean().exec();
    const rows = candidates.slice(0, inboxPageSize);
    const next = candidates.length > inboxPageSize ? rows.at(-1)?._id.toHexString() : undefined;
    if (!rows.length) return { notices: [], next };
    const taskNotices = rows.filter((row) => row.kind === "task" || row.kind == null);
    const invitationNotices = rows.filter((row) => row.kind === "workspace_invitation");
    const projects = [...new Set(taskNotices.flatMap((row) => row.project_id ? [row.project_id] : []))];
    const visible = await Promise.all(projects.map(async (id) => {
      try {
        await domainController.getProject(actor, id);
        return id;
      } catch (error) {
        if (error instanceof AppError && [403, 404].includes(error.statusCode)) return null;
        throw error;
      }
    }));
    const active = await Task.find({
      task_id: { $in: taskNotices.flatMap((row) => row.task_id ? [row.task_id] : []) }, deleted_at: null,
    }).select("task_id project_id").lean().exec();
    const tasks = new Map(active.map((task) => [task.task_id, task.project_id]));
    const invites = new Map<string, string>();
    if (invitationNotices.length) {
      const recipient = await Member.findOne({ member_id: actor.member_id, is_active: { $ne: false } }).select("email").lean().exec();
      if (recipient?.email) {
        const workspaces = await Workspace.find({
          workspace_id: { $in: invitationNotices.map((row) => row.workspace_id) }, app_name: "vynzo", status: "active",
        }).select("workspace_id").lean().exec();
        const pending = await Invitation.find({
          invitation_id: { $in: invitationNotices.flatMap((row) => row.invitation_id ? [row.invitation_id] : []) }, email: recipient.email,
          workspace_id: { $in: workspaces.map((workspace) => workspace.workspace_id) }, app_name: "vynzo",
          revoked_at: null, accepted_at: null, expires_at: { $gt: new Date() },
        }).select("invitation_id workspace_id").lean().exec();
        for (const invitation of pending) invites.set(invitation.invitation_id, invitation.workspace_id);
      }
    }
    const notices = [];
    for (const row of rows) {
      const base = {
        id: row._id.toHexString(), notification_id: row.notification_id, member_id: row.member_id,
        event_id: row.event_id, workspace_id: row.workspace_id, title: row.title,
        read_at: row.read_at?.toISOString() ?? null,
        created_date: (row.created_date ?? row._id.getTimestamp()).toISOString(),
        updated_date: row.updated_date?.toISOString(),
      };
      if (row.kind === "workspace_invitation") {
        if (row.invitation_id && invites.get(row.invitation_id) === row.workspace_id) {
          notices.push({ ...base, kind: "workspace_invitation" as const, invitation_id: row.invitation_id });
        }
      } else if ((row.kind === "task" || row.kind == null) && row.project_id && row.task_id
        && visible.includes(row.project_id) && tasks.get(row.task_id) === row.project_id) {
        notices.push({ ...base, kind: "task" as const, project_id: row.project_id, task_id: row.task_id });
      }
    }
    return { notices, next };
  },

  async readNotification(actor: Actor, notificationId: string) {
    const result = await MemberNotification.updateOne({ member_id: actor.member_id, notification_id: notificationId },
      { $set: { read_at: new Date() } }).exec();
    if (!result.matchedCount) throw new AppError(404, "not_found", "Notification not found");
    return null;
  },

  async dashboard(actor: Actor, now = new Date()) {
    const workspaces = await workspaceController.listWorkspaces(actor);
    const projects = (await Promise.all(workspaces.filter((workspace) => workspace.status === "active")
      .map((workspace) => domainController.listProjects(actor, workspace.workspace_id)))).flat();
    const projectIds = projects.map((project) => project.project_id);
    const workflows = await Project.find({ app_name: "vynzo", project_id: { $in: projectIds }, status: "active" })
      .select("project_id primary_board_id primary_columns additional_boards").lean().exec();
    const repairedBoards = new Map(await Promise.all(workflows
      .filter((project) => !project.primary_board_id || !project.primary_columns?.length)
      .map(async ({ project_id }) => [project_id, await domainController.getBoard(actor, project_id)] as const)));
    const [tasks, activity] = await Promise.all([
      Task.find({ app_name: "vynzo", project_id: { $in: projectIds }, deleted_at: null, status: "active" })
        .select("task_id project_id board_id title column_id team_id assignee_id due_date updated_date parent_task_id")
        .sort({ updated_date: -1 }).lean().exec(),
      ProjectActivity.find({ project_id: { $in: projectIds } }).sort({ _id: -1 }).limit(10).lean().exec(),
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
