import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import domainController from "./domain.controller.ts";
import workspaceController from "./workspace.controller.ts";
import { recurrenceTaskId, validateWebhookUrl, webhookOrigins } from "./integration.rules.ts";
import { getEnv } from "@/config/env.ts";
import { activeMember } from "@/infrastructure/db/prisma-filters.ts";
import { getPrisma, prismaTransaction } from "@/infrastructure/db/prisma.ts";
import { TaskRecurrence } from "@/schemas/collections/integration.schema.ts";
import { Member } from "@/schemas/collections/member.schema.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import { hashToken } from "@/shared/auth/token.ts";
import { AppError } from "@/shared/errors/index.ts";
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
const invalidKey = () => new AppError(401, "unauthorized", "Invalid API key");
export const auditPageLimit = 1000;
export const importTaskLimit = 100;

interface AuditCursor {
  occurredAt: Date;
  id: string;
}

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
    transfer: {
      scope: "primary_board_top_level_tasks",
      destination: "existing_project_with_matching_team_and_column_ids",
      max_tasks_per_request: importTaskLimit,
    },
    tasks: primary.tasks.filter((task) => !task.parent_task_id)
      .map(({ title, team_id, column_id, description }) => ({ title, team_id, column_id, description })),
  };
}

export const integrations = {
  async list(actor: Actor, projectId: string) {
    await domainController.requireProjectManager(projectId, actor.member_id);
    const [keys, hooks, recurrences] = await Promise.all([
      getPrisma().projectApiKey.findMany({ where: { project_id: projectId }, select: { key_id: true, name: true } }),
      getPrisma().projectWebhook.findMany({ where: { project_id: projectId }, select: { hook_id: true, url: true } }),
      getPrisma().taskRecurrence.findMany({
        where: { project_id: projectId },
        select: { recurrence_id: true, title: true, interval_days: true, next_run_at: true, halted_at: true, halt_reason: true },
      }),
    ]);
    return { keys, hooks, recurrences, webhookOrigins: webhookOrigins(configuredOrigins()) };
  },

  async createKey(actor: Actor, projectId: string, name: string) {
    await domainController.requireProjectManager(projectId, actor.member_id);
    const token = `vynzo_${randomBytes(32).toString("base64url")}`;
    const key_id = randomUUID();
    await getPrisma().projectApiKey.create({
      data: { key_id, token_hash: hashToken(token), project_id: projectId, created_by: actor.member_id, name },
      select: { id: true },
    });
    return { key_id, token };
  },

  async publicExport(token: string) {
    const key = await getPrisma().projectApiKey.findUnique({
      where: { token_hash: hashToken(token) },
      select: { created_by: true, project_id: true },
    });
    const creator = key && await getPrisma().member.findFirst({
      where: { member_id: key.created_by, ...activeMember }, select: { member_id: true },
    });
    if (!key || !creator) throw invalidKey();
    try {
      await domainController.requireProjectManager(key.project_id, creator.member_id);
      return await exportProject({ member_id: creator.member_id, email: "" }, key.project_id);
    } catch (error) {
      if (error instanceof AppError && [403, 404].includes(error.statusCode)) throw invalidKey();
      throw error;
    }
  },

  async createHook(actor: Actor, projectId: string, input: string) {
    await domainController.requireProjectManager(projectId, actor.member_id);
    const url = validateWebhookUrl(input, configuredOrigins());
    const secret = randomBytes(32).toString("base64url");
    const hook_id = randomUUID();
    await getPrisma().projectWebhook.create({
      data: { hook_id, project_id: projectId, url, secret: sealSecret(secret) },
      select: { id: true },
    });
    return { hook_id, secret };
  },

  async createRecurrence(actor: Actor, projectId: string, input: ImportTask & { interval_days: number; next_run_at: string }) {
    await domainController.requireProjectManager(projectId, actor.member_id);
    const board = await domainController.getBoard(actor, projectId);
    if (!board.columns.some((column) => column.column_id === input.column_id) || !board.teams.some((team) => team.team_id === input.team_id)) {
      throw new AppError(422, "validation_error", "Select a primary-board column and an active project team");
    }
    const starts = new Date(input.next_run_at);
    if (starts <= new Date()) throw new AppError(422, "validation_error", "First run must be in the future");
    const recurrence_id = randomUUID();
    await getPrisma().taskRecurrence.create({
      data: { recurrence_id, project_id: projectId, created_by: actor.member_id, title: input.title,
        team_id: input.team_id, column_id: input.column_id, interval_days: input.interval_days, next_run_at: starts },
    });
    return { recurrence_id };
  },

  async remove(actor: Actor, projectId: string, kind: "keys" | "webhooks" | "recurrences", id: string) {
    await domainController.requireProjectManager(projectId, actor.member_id);
    const count = kind === "keys"
      ? (await getPrisma().projectApiKey.deleteMany({ where: { key_id: id, project_id: projectId } })).count
      : kind === "webhooks"
        ? (await getPrisma().projectWebhook.deleteMany({ where: { hook_id: id, project_id: projectId } })).count
        : (await getPrisma().taskRecurrence.deleteMany({ where: { recurrence_id: id, project_id: projectId } })).count;
    if (!count) throw missing();
    return null;
  },

  exportProject,

  async importTasks(actor: Actor, projectId: string, rows: ImportTask[]) {
    await domainController.requireProjectManager(projectId, actor.member_id);
    const { columns, teams } = await domainController.getBoard(actor, projectId);
    const columnIds = new Set(columns.map((column) => column.column_id));
    const teamIds = new Set(teams.map((team) => team.team_id));
    for (const row of rows) {
      if (!columnIds.has(row.column_id) || !teamIds.has(row.team_id)) {
        throw new AppError(422, "validation_error", "Each task requires a primary-board column and an active project team");
      }
    }
    const digest = createHash("sha256").update(JSON.stringify([projectId, actor.member_id, rows])).digest("hex");
    const results = [];
    for (const [index, row] of rows.entries()) {
      const taskId = createHash("sha256").update(digest).update(String(index)).digest("hex").slice(0, 32);
      results.push(await domainController.createTask(actor, projectId, row, taskId, async (session) => {
        await domainController.requireProjectManager(projectId, actor.member_id, session);
      }));
    }
    return results;
  },

  async audit(actor: Actor, workspaceId: string, limit: number, cursor?: AuditCursor) {
    const workspace = await workspaceController.getWorkspace(actor, workspaceId);
    const prisma = getPrisma();
    if (workspace.owner_member_id !== actor.member_id && !await prisma.workspaceMembership.findFirst({
      where: { workspace_id: workspaceId, member_id: actor.member_id, status: "active", role_code: "ADMIN" },
      select: { id: true },
    })) {
      throw new AppError(403, "forbidden", "Workspace manager required");
    }
    // Include legacy project-only events, including events on archived projects.
    const projectRows = await prisma.project.findMany({
      where: { app_name: "vynzo", workspace_id: workspaceId }, select: { project_id: true },
    });
    const scope = { OR: [{ workspace_id: workspaceId }, {
      OR: [{ workspace_id: null }, { workspace_id: { isSet: false } }],
      project_id: { in: projectRows.map(({ project_id }) => project_id) },
    }] };
    const before = cursor ? { OR: [
      { occurred_at: { lt: cursor.occurredAt } },
      { occurred_at: cursor.occurredAt, id: { lt: cursor.id } },
    ] } : null;
    const rows = await prisma.projectActivity.findMany({
      where: before ? { AND: [scope, before] } : scope,
      select: { id: true, event_id: true, project_id: true, type: true, actor_id: true, resource_id: true, occurred_at: true },
      orderBy: [{ occurred_at: "desc" }, { id: "desc" }],
      take: limit + 1,
    });
    const last = rows.length > limit ? rows[limit - 1] : undefined;
    return {
      rows: rows.slice(0, limit).map(({ event_id, project_id, type, actor_id, resource_id, occurred_at }) => ({
        event_id, project_id: project_id ?? undefined, type, actor_id, resource_id, occurred_at: occurred_at.toISOString(),
      })),
      next: last ? `${last.occurred_at.getTime()}:${last.id}` : undefined,
    };
  },
};

const unfinished = { OR: [{ finished_at: null }, { finished_at: { isSet: false } }] };

async function deliverWebhooks() {
  const now = new Date();
  const prisma = getPrisma();
  const due = { ...unfinished, next_at: { lte: now } };
  for (let index = 0; index < 10; index++) {
    const receipt = await prisma.webhookDelivery.findFirst({ where: due, orderBy: { next_at: "asc" } });
    if (!receipt) return;
    const lease = await prisma.webhookDelivery.updateMany({
      where: { ...due, id: receipt.id },
      data: { attempts: { increment: 1 }, next_at: new Date(now.getTime() + 120_000) },
    });
    if (!lease.count) continue;
    const attempts = receipt.attempts + 1;
    const owned = { ...unfinished, id: receipt.id, attempts };
    try {
      const hook = await prisma.projectWebhook.findUnique({ where: { hook_id: receipt.hook_id } });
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
      await prisma.webhookDelivery.updateMany({
        where: owned,
        data: { outcome: hook ? "delivered" : "hook_removed", finished_at: now, purge_at: new Date(now.getTime() + 7 * day) },
      });
    } catch {
      const data = attempts >= 6
        ? { outcome: "failed", finished_at: now, purge_at: new Date(now.getTime() + 7 * day) }
        : { next_at: new Date(Date.now() + 60_000 * 2 ** attempts) };
      await prisma.webhookDelivery.updateMany({ where: owned, data });
    }
  }
}

export async function queueWebhookDeliveries(now = new Date()) {
  const prisma = getPrisma();
  const due = { ...unfinished, next_at: { lte: now } };
  for (let index = 0; index < 10; index++) {
    const claimId = randomUUID();
    const item = await prisma.projectEventOutbox.findFirst({ where: due, orderBy: { next_at: "asc" } });
    if (!item) return;
    const lease = await prisma.projectEventOutbox.updateMany({
      where: { ...due, id: item.id },
      data: { claim_id: claimId, next_at: new Date(now.getTime() + 120_000) },
    });
    if (!lease.count) continue;

    await prismaTransaction(async (tx) => {
      const claimed = await tx.projectEventOutbox.updateMany({
        where: { ...unfinished, id: item.id, claim_id: claimId },
        data: { finished_at: now, purge_at: new Date(now.getTime() + 7 * day), claim_id: { unset: true } },
      });
      if (!claimed.count) return;
      const hooks = await tx.projectWebhook.findMany({
        where: {
          project_id: item.project_id,
          OR: [{ created_date: { lte: item.occurred_at } }, { created_date: null }, { created_date: { isSet: false } }],
        },
        select: { hook_id: true },
      });
      for (const { hook_id } of hooks) {
        const key = { hook_id, event_id: item.event_id };
        await tx.webhookDelivery.upsert({
          where: { hook_id_event_id: key },
          create: { ...key, payload: item.payload, next_at: now },
          update: {},
        });
      }
    });
  }
}

class RecurrenceClaimLost extends Error {}

export async function generateRecurrences(now = new Date(), afterClaim?: (id: string) => Promise<void>) {
  for (let index = 0; index < 10; index++) {
    const claimId = randomUUID();
    const recurrence = await TaskRecurrence.findOneAndUpdate(
      { next_run_at: { $lte: now }, halted_at: null, $or: [{ lease_until: null }, { lease_until: { $lte: now } }] },
      { $set: { claim_id: claimId, lease_until: new Date(now.getTime() + 120_000) } },
      { sort: { next_run_at: 1 }, returnDocument: "after" },
    ).lean().exec();
    if (!recurrence) return;

    const claim = { _id: recurrence._id, claim_id: claimId, next_run_at: recurrence.next_run_at, halted_at: null };
    try {
      await afterClaim?.(recurrence.recurrence_id);
      if (!Number.isInteger(recurrence.interval_days) || recurrence.interval_days < 1 || recurrence.interval_days > 365) {
        throw new AppError(422, "validation_error", "Invalid recurrence interval");
      }
      await domainController.createTask({ member_id: recurrence.created_by, email: "" }, recurrence.project_id, {
        title: recurrence.title, team_id: recurrence.team_id, column_id: recurrence.column_id,
      }, recurrenceTaskId(recurrence.recurrence_id, recurrence.next_run_at), async (session) => {
        const activeCreator = await Member.exists({ member_id: recurrence.created_by, is_active: { $ne: false } }).session(session);
        if (!activeCreator) throw new AppError(403, "forbidden", "Inactive member");
        await domainController.requireProjectManager(recurrence.project_id, recurrence.created_by, session);
        const advanced = await TaskRecurrence.updateOne(claim, {
          $set: { next_run_at: new Date(recurrence.next_run_at.getTime() + recurrence.interval_days * day) },
          $unset: { lease_until: 1, claim_id: 1 },
        }, { session }).exec();
        if (!advanced.matchedCount) throw new RecurrenceClaimLost();
      });
    } catch (error) {
      if (error instanceof RecurrenceClaimLost) continue;
      if (error instanceof AppError && [403, 404, 422].includes(error.statusCode)) {
        await TaskRecurrence.updateOne(claim, {
          $set: { halted_at: now, halt_reason: error.message }, $unset: { lease_until: 1, claim_id: 1 },
        }).exec();
      }
      logger.warn({ recurrenceId: recurrence.recurrence_id }, "Could not generate recurring task");
    }
  }
}

export function startIntegrationWorkers() {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await Promise.all([queueWebhookDeliveries().then(deliverWebhooks), generateRecurrences()]);
    } catch {
      logger.error("Integration worker failed");
    } finally {
      running = false;
    }
  };
  const interval = setInterval(() => void tick(), 15_000);
  interval.unref();
  return () => clearInterval(interval);
}
