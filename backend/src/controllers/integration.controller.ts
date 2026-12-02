import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import domainController from "./domain.controller.ts";
import workspaceController from "./workspace.controller.ts";
import { recurrenceTaskId, validateWebhookUrl, webhookOrigins } from "./integration.rules.ts";
import { getEnv } from "@/config/env.ts";
import { ProjectKey, ProjectWebhook, TaskRecurrence, WebhookDelivery } from "@/schemas/collections/integration.schema.ts";
import { ProjectActivity } from "@/schemas/collections/collaboration.schema.ts";
import { User } from "@/schemas/collections/user.schema.ts";
import type { Actor } from "@/schemas/types/user.types.ts";
import { hashToken } from "@/shared/auth/token.ts";
import { AppError } from "@/shared/errors/index.ts";
import { onProjectChange } from "@/shared/realtime/project-events.ts";
import { logger } from "@/shared/utils/logger.ts";

interface ImportTask {
  title: string;
  team_id: string;
  column_id: string;
  description?: string;
}

const day = 86_400_000;
const configuredOrigins = () => getEnv().WEBHOOK_ALLOWED_ORIGINS;
const missing = () => new AppError(404, "not_found", "Integration not found");

function encryptionKey() {
  return createHash("sha256").update("vynzo:webhooks:").update(getEnv().JWT_SECRET).digest();
}

function sealSecret(secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64");
}

function unsealSecret(sealed: string) {
  const data = Buffer.from(sealed, "base64");
  const cipher = createDecipheriv("aes-256-gcm", encryptionKey(), data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString("utf8");
}

async function exportProject(actor: Actor, projectId: string) {
  const project = await domainController.getProject(actor, projectId);
  const primary = await domainController.getBoard(actor, projectId);
  const boards = await domainController.listBoards(actor, projectId);
  const additional = await Promise.all(boards.filter((board) => !board.is_primary)
    .map((board) => domainController.getBoard(actor, projectId, board.board_id)));
  return { project: { project_id: project.project_id, name: project.name }, boards: [primary, ...additional].map(({ board, columns, tasks }) =>
    ({ board, columns, tasks: tasks.map(({ task_id, title, description, team_id, column_id, priority, due_date }) =>
      ({ task_id, title, description, team_id, column_id, priority, due_date })) })),
    tasks: primary.tasks.map(({ title, team_id, column_id, description }) => ({ title, team_id, column_id, description })) };
}

async function getOrCreateTask(actor: Actor, projectId: string, row: ImportTask, id: string) {
  const existing = await domainController.findTask(id);
  if (existing) return existing;
  try {
    return await domainController.createTask(actor, projectId, row, id);
  } catch (error) {
    const concurrent = await domainController.findTask(id);
    if (concurrent) return concurrent;
    throw error;
  }
}

export const integrations = {
  async list(actor: Actor, projectId: string) {
    await domainController.requireProjectManager(projectId, actor.user_id);
    const [keys, hooks, recurrences] = await Promise.all([
      ProjectKey.find({ project_id: projectId }).select("key_id name -_id").lean().exec(),
      ProjectWebhook.find({ project_id: projectId }).select("hook_id url -_id").lean().exec(),
      TaskRecurrence.find({ project_id: projectId }).select("recurrence_id title interval_days next_run_at -_id").lean().exec(),
    ]);
    return { keys, hooks, recurrences, webhookOrigins: webhookOrigins(configuredOrigins()) };
  },

  async createKey(actor: Actor, projectId: string, name: string) {
    await domainController.requireProjectManager(projectId, actor.user_id);
    const token = `vynzo_${randomBytes(32).toString("base64url")}`;
    const key_id = randomUUID();
    await ProjectKey.create({ key_id, token_hash: hashToken(token), project_id: projectId, created_by: actor.user_id, name });
    return { key_id, token };
  },

  async publicExport(token: string) {
    const key = await ProjectKey.findOne({ token_hash: hashToken(token) }).lean().exec();
    const creator = key && await User.findOne({ user_id: key.created_by, is_active: { $ne: false } }).select("user_id").lean().exec();
    if (!key || !creator) throw new AppError(401, "unauthorized", "Invalid API key");
    await domainController.requireProjectManager(key.project_id, creator.user_id);
    return exportProject({ user_id: creator.user_id, email: "" }, key.project_id);
  },

  async createHook(actor: Actor, projectId: string, input: string) {
    await domainController.requireProjectManager(projectId, actor.user_id);
    const url = validateWebhookUrl(input, configuredOrigins());
    const secret = randomBytes(32).toString("base64url");
    const hook_id = randomUUID();
    await ProjectWebhook.create({ hook_id, project_id: projectId, url, secret: sealSecret(secret) });
    return { hook_id, secret };
  },

  async createRecurrence(actor: Actor, projectId: string, input: ImportTask & { interval_days: number; next_run_at: string }) {
    const project = await domainController.requireProjectManager(projectId, actor.user_id);
    const board = await domainController.getBoard(actor, projectId);
    if (!board.columns.some((column) => column.column_id === input.column_id) || !project.team_ids.includes(input.team_id)) {
      throw new AppError(422, "validation_error", "Select a column and active team on this project");
    }
    const starts = new Date(input.next_run_at);
    if (starts <= new Date()) throw new AppError(422, "validation_error", "First run must be in the future");
    const recurrence_id = randomUUID();
    await TaskRecurrence.create({ ...input, recurrence_id, next_run_at: starts, project_id: projectId, created_by: actor.user_id });
    return { recurrence_id };
  },

  async remove(actor: Actor, projectId: string, kind: "keys" | "webhooks" | "recurrences", id: string) {
    await domainController.requireProjectManager(projectId, actor.user_id);
    const result = kind === "keys" ? await ProjectKey.deleteOne({ key_id: id, project_id: projectId }).exec()
      : kind === "webhooks" ? await ProjectWebhook.deleteOne({ hook_id: id, project_id: projectId }).exec()
      : await TaskRecurrence.deleteOne({ recurrence_id: id, project_id: projectId }).exec();
    if (!result.deletedCount) throw missing();
    return null;
  },

  exportProject,

  async importTasks(actor: Actor, projectId: string, rows: ImportTask[]) {
    await domainController.requireProjectManager(projectId, actor.user_id);
    const { columns, teams } = await domainController.getBoard(actor, projectId);
    const columnIds = new Set(columns.map((column) => column.column_id));
    const teamIds = new Set(teams.map((team) => team.team_id));
    for (const row of rows) {
      if (!columnIds.has(row.column_id) || !teamIds.has(row.team_id)) throw new AppError(422, "validation_error", "Each task requires a column and an active project team");
    }
    const digest = createHash("sha256").update(JSON.stringify([projectId, actor.user_id, rows])).digest("hex");
    const results = [];
    for (const [index, row] of rows.entries()) {
      const taskId = createHash("sha256").update(digest).update(String(index)).digest("hex").slice(0, 32);
      results.push(await getOrCreateTask(actor, projectId, row, taskId));
    }
    return results;
  },

  async audit(actor: Actor, workspaceId: string) {
    const workspace = await workspaceController.getWorkspace(actor, workspaceId);
    const members = await workspaceController.listMembers(actor, workspaceId);
    if (workspace.owner_user_id !== actor.user_id && !members.some((member) => member.user_id === actor.user_id && member.role_code === "ADMIN")) {
      throw new AppError(403, "forbidden", "Workspace manager required");
    }
    const projects = await domainController.listProjects(actor, workspaceId);
    return ProjectActivity.find({ $or: [{ workspace_id: workspaceId }, { project_id: { $in: projects.map((project) => project.project_id) } }] })
      .select("event_id project_id type actor_id resource_id occurred_at -_id").sort({ occurred_at: -1 }).limit(1000).lean().exec();
  },
};

async function deliverWebhooks() {
  const now = new Date();
  for (let index = 0; index < 10; index++) {
    const receipt = await WebhookDelivery.findOneAndUpdate(
      { next_at: { $lte: now }, finished_at: null },
      { $inc: { attempts: 1 }, $set: { next_at: new Date(now.getTime() + 120_000) } },
      { sort: { next_at: 1 }, new: true },
    ).lean().exec();
    if (!receipt) return;
    try {
      const hook = await ProjectWebhook.findOne({ hook_id: receipt.hook_id }).lean().exec();
      if (hook) {
        const url = validateWebhookUrl(hook.url, configuredOrigins());
        const timestamp = Math.floor(Date.now() / 1000).toString();
        const signature = createHmac("sha256", unsealSecret(hook.secret)).update(timestamp).update(".").update(receipt.payload).digest("hex");
        const response = await fetch(url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
          headers: { "content-type": "application/json", "x-vynzo-event": receipt.event_id, "x-vynzo-timestamp": timestamp, "x-vynzo-signature": signature },
          body: receipt.payload });
        await response.body?.cancel();
        if (!response.ok) throw new Error("Webhook receiver rejected delivery");
      }
      await WebhookDelivery.updateOne({ _id: receipt._id }, { $set: { finished_at: now, purge_at: new Date(now.getTime() + 7 * day) } }).exec();
    } catch {
      const patch = receipt.attempts >= 6
        ? { finished_at: now, purge_at: new Date(now.getTime() + 7 * day) }
        : { next_at: new Date(Date.now() + 60_000 * 2 ** receipt.attempts) };
      await WebhookDelivery.updateOne({ _id: receipt._id }, { $set: patch }).exec();
    }
  }
}

async function generateRecurrences() {
  const now = new Date();
  for (let index = 0; index < 10; index++) {
    const recurrence = await TaskRecurrence.findOneAndUpdate(
      { next_run_at: { $lte: now }, $or: [{ lease_until: null }, { lease_until: { $lte: now } }] },
      { $set: { lease_until: new Date(now.getTime() + 120_000) } },
      { sort: { next_run_at: 1 }, new: true },
    ).lean().exec();
    if (!recurrence) return;
    try {
      const activeCreator = await User.exists({ user_id: recurrence.created_by, is_active: { $ne: false } });
      if (!activeCreator) throw new AppError(403, "forbidden", "Inactive user");
      await domainController.requireProjectManager(recurrence.project_id, recurrence.created_by);
      await getOrCreateTask({ user_id: recurrence.created_by, email: "" }, recurrence.project_id, {
        title: recurrence.title, team_id: recurrence.team_id, column_id: recurrence.column_id,
      }, recurrenceTaskId(recurrence.recurrence_id, recurrence.next_run_at));
      await TaskRecurrence.updateOne({ _id: recurrence._id, next_run_at: recurrence.next_run_at }, {
        $set: { next_run_at: new Date(recurrence.next_run_at.getTime() + recurrence.interval_days * day) },
        $unset: { lease_until: 1 },
      }).exec();
    } catch (error) {
      const permanent = error instanceof AppError && [403, 404, 422].includes(error.statusCode);
      if (permanent) {
        await TaskRecurrence.updateOne({ _id: recurrence._id }, { $set: { lease_until: new Date(now.getTime() + day) } }).exec();
      }
      logger.warn({ recurrenceId: recurrence.recurrence_id }, "Could not generate recurring task");
    }
  }
}

export function startIntegrationWorkers() {
  const unsubscribe = onProjectChange((event) => {
    void ProjectWebhook.find({ project_id: event.projectId }).select("hook_id").lean().exec().then(async (hooks) => {
      if (!hooks.length) return;
      await WebhookDelivery.bulkWrite(hooks.map((hook) => ({ updateOne: {
        filter: { hook_id: hook.hook_id, event_id: event.eventId },
        update: { $setOnInsert: { payload: JSON.stringify(event), next_at: new Date() } }, upsert: true,
      } })));
    }).catch(() => logger.error({ eventId: event.eventId }, "Could not queue webhook"));
  });
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await Promise.all([deliverWebhooks(), generateRecurrences()]);
    } catch {
      logger.error("Integration worker failed");
    } finally {
      running = false;
    }
  };
  const interval = setInterval(() => void tick(), 15_000);
  interval.unref();
  return () => { clearInterval(interval); unsubscribe(); };
}
