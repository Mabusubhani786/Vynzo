import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import domainController from "./domain.controller.ts";
import workspaceController from "./workspace.controller.ts";
import { notifyProjectMentions } from "./productivity.notifications.ts";
import { TaskComment, ProjectActivity, UserNotification } from "@/schemas/collections/collaboration.schema.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import { Project } from "@/schemas/collections/project.schema.ts";
import { Invitation } from "@/schemas/collections/invitation.schema.ts";
import { User } from "@/schemas/collections/user.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import type { Actor } from "@/schemas/types/user.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { onProjectChange, projectTransaction } from "@/shared/realtime/project-events.ts";
import { logger } from "@/shared/utils/logger.ts";

interface Notice {
  userId: string;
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

async function taskFor(actor: Actor, taskId: string) {
  const task = await activeTask(taskId);
  const project = await domainController.getProject(actor, task.project_id);
  return { task, project };
}

export async function notifyUser(input: Notice): Promise<void> {
  const project = await domainController.getProject({ user_id: input.userId, email: "" }, input.projectId)
    .catch((error: unknown) => {
      if (error instanceof AppError && [403, 404].includes(error.statusCode)) return null;
      throw error;
    });
  if (!project) return;
  await UserNotification.updateOne(
    { user_id: input.userId, event_id: input.eventId },
    { $setOnInsert: { kind: "task", notification_id: randomUUID(), project_id: input.projectId, workspace_id: project.workspace_id,
      task_id: input.taskId, title: input.title } },
    { upsert: true },
  ).exec();
}

export function installCollaborationEvents() {
  return onProjectChange((event) => {
    void (async () => {
      await ProjectActivity.updateOne({ event_id: event.eventId }, { $setOnInsert: {
        project_id: event.projectId, actor_id: event.actorId, type: event.type,
        resource_id: event.resourceId, occurred_at: new Date(event.occurredAt),
      } }, { upsert: true }).exec();
      if (event.type !== "task.created" && event.type !== "task.updated" && event.type !== "task.moved") return;
      const task = await activeTask(event.resourceId);
      if (task.description && (event.type === "task.created" || event.type === "task.updated")) {
        await notifyProjectMentions({
          actorId: event.actorId, projectId: event.projectId, taskId: task.task_id,
          content: task.description, eventId: `description:${task.task_id}`,
        }, notifyUser);
      }
      if (task.assignee_id && task.assignee_id !== event.actorId) {
        await notifyUser({
          userId: task.assignee_id, projectId: event.projectId, taskId: event.resourceId,
          title: event.type === "task.created" ? `Task assigned: ${task.title}` : `Task updated: ${task.title}`,
          eventId: event.eventId,
        });
      }
    })().catch((error: unknown) => logger.error({ err: error, eventId: event.eventId }, "Unable to record project event"));
  });
}

export const collaboration = {
  async comments(actor: Actor, taskId: string, before?: string) {
    await taskFor(actor, taskId);
    return TaskComment.find({ task_id: taskId, ...(before && { _id: { $lt: new mongoose.Types.ObjectId(before) } }) })
      .sort({ _id: -1 }).limit(50).lean().exec();
  },

  async addComment(actor: Actor, taskId: string, content: string) {
    const { task, project } = await taskFor(actor, taskId);
    const commentId = randomUUID();
    const comment = await projectTransaction(async (session, record) => {
      const [created] = await TaskComment.create([{ comment_id: commentId, task_id: taskId, project_id: task.project_id,
        author_id: actor.user_id, author_name: actor.name || "Member", content }], { session });
      record(project.workspace_id, { projectId: task.project_id, type: "comment.created", resourceId: taskId, actorId: actor.user_id });
      return created!;
    });
    const participants = new Set([task.reporter_id, task.assignee_id]);
    participants.delete(actor.user_id);
    const notices = [...participants].flatMap((userId) => userId ? [notifyUser({
      userId, projectId: task.project_id, taskId, title: `New comment on ${task.title}`, eventId: comment.comment_id,
    })] : []);
    notices.push(notifyProjectMentions({
      actorId: actor.user_id, projectId: task.project_id, taskId, content, eventId: comment.comment_id,
    }, notifyUser).then(() => undefined));
    await Promise.allSettled(notices);
    return comment.toObject();
  },

  async changeComment(actor: Actor, taskId: string, commentId: string, content?: string) {
    const { task, project } = await taskFor(actor, taskId);
    const filter = { task_id: taskId, comment_id: commentId, author_id: actor.user_id };
    const result = await projectTransaction(async (session, record) => {
      const changed = content === undefined
        ? await TaskComment.findOneAndDelete(filter, { session }).lean().exec()
        : await TaskComment.findOneAndUpdate(filter, { $set: { content } }, { new: true, session }).lean().exec();
      if (!changed) throw new AppError(404, "not_found", "Comment not found");
      record(project.workspace_id, { projectId: task.project_id, type: content === undefined ? "comment.deleted" : "comment.updated",
        resourceId: taskId, actorId: actor.user_id });
      return changed;
    });
    if (content !== undefined) {
      await notifyProjectMentions({
        actorId: actor.user_id, projectId: task.project_id, taskId, content, eventId: commentId,
      }, notifyUser).catch((error: unknown) => logger.error({ err: error }, "Unable to deliver mention"));
    }
    return content === undefined ? null : result;
  },

  async activity(actor: Actor, projectId: string, before?: string) {
    await domainController.getProject(actor, projectId);
    return ProjectActivity.find({ project_id: projectId, ...(before && { _id: { $lt: new mongoose.Types.ObjectId(before) } }) })
      .sort({ _id: -1 }).limit(50).lean().exec();
  },

  async notifications(actor: Actor) {
    const rows = await UserNotification.find({ user_id: actor.user_id }).sort({ _id: -1 }).limit(100).lean().exec();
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
      task_id: { $in: taskNotices.map((row) => row.task_id) }, deleted_at: null,
    }).select("task_id project_id").lean().exec();
    const tasks = new Map(active.map((task) => [task.task_id, task.project_id]));
    const invites = new Map<string, string>();
    if (invitationNotices.length) {
      const recipient = await User.findOne({ user_id: actor.user_id, is_active: { $ne: false } }).select("email").lean().exec();
      if (recipient?.email) {
        const workspaces = await Workspace.find({
          workspace_id: { $in: invitationNotices.map((row) => row.workspace_id) }, app_name: "vynzo", status: "active",
        }).select("workspace_id").lean().exec();
        const pending = await Invitation.find({
          invitation_id: { $in: invitationNotices.map((row) => row.invitation_id) }, email: recipient.email,
          workspace_id: { $in: workspaces.map((workspace) => workspace.workspace_id) }, app_name: "vynzo",
          revoked_at: null, accepted_at: null, expires_at: { $gt: new Date() },
        }).select("invitation_id workspace_id").lean().exec();
        for (const invitation of pending) invites.set(invitation.invitation_id, invitation.workspace_id);
      }
    }
    const notices = [];
    for (const row of rows) {
      const base = {
        _id: String(row._id), notification_id: row.notification_id, user_id: row.user_id,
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
    return notices;
  },

  async readNotification(actor: Actor, notificationId: string) {
    const result = await UserNotification.updateOne({ user_id: actor.user_id, notification_id: notificationId },
      { $set: { read_at: new Date() } }).exec();
    if (!result.matchedCount) throw new AppError(404, "not_found", "Notification not found");
    return null;
  },

  async dashboard(actor: Actor) {
    const workspaces = await workspaceController.listWorkspaces(actor);
    const projects = (await Promise.all(workspaces.filter((workspace) => workspace.status === "active")
      .map((workspace) => domainController.listProjects(actor, workspace.workspace_id)))).flat();
    const projectIds = projects.map((project) => project.project_id);
    const [tasks, workflows, activity] = await Promise.all([
      Task.find({ project_id: { $in: projectIds }, deleted_at: null, status: "active" })
        .select("task_id project_id board_id title column_id team_id assignee_id due_date updated_date parent_task_id")
        .sort({ updated_date: -1 }).lean().exec(),
      Project.find({ project_id: { $in: projectIds } }).select("project_id primary_columns additional_boards").lean().exec(),
      ProjectActivity.find({ project_id: { $in: projectIds } }).sort({ _id: -1 }).limit(10).lean().exec(),
    ]);
    const parentIds = new Set(tasks.flatMap((task) => task.parent_task_id ? [task.parent_task_id] : []));
    const leafTasks = tasks.filter((task) => !parentIds.has(task.task_id));
    const columnsByProject = new Map(workflows.map((project) => [
      project.project_id,
      new Map([...(project.primary_columns ?? []), ...(project.additional_boards ?? []).flatMap((board) => board.columns)]
        .map((column) => [column.column_id, Boolean(column.is_done)])),
    ]));
    const progress = new Map(projectIds.map((id) => [id, { total: 0, completed: 0 }]));
    const done = (task: (typeof tasks)[number]) => columnsByProject.get(task.project_id)?.get(task.column_id) === true;
    for (const task of leafTasks) {
      const summary = progress.get(task.project_id);
      if (!summary) continue;
      summary.total += 1;
      if (done(task)) summary.completed += 1;
    }
    const now = new Date();
    return { workspaces, projects: projects.map((project) => ({ ...project, ...progress.get(project.project_id) })),
      taskCount: leafTasks.length, completedCount: leafTasks.filter(done).length, activity,
      myTasks: leafTasks.filter((task) => task.assignee_id === actor.user_id).slice(0, 20),
      overdueTasks: leafTasks.filter((task) => !done(task) && task.due_date && task.due_date < now).slice(0, 20),
      recentTasks: tasks.slice(0, 20) };
  },
};
