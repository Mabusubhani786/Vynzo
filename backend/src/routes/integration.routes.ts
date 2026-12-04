import type { FastifyInstance, FastifyRequest } from "fastify";
import { Types } from "mongoose";
import { z } from "zod";
import { auditPageLimit, importTaskLimit, integrations } from "@/controllers/integration.controller.ts";
import identityController from "@/controllers/identity.controller.ts";
import { makeAuthenticate } from "@/shared/auth/authenticate.ts";
import { AppError } from "@/shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "@/shared/utils/response.ts";

const project = z.object({ projectId: z.string().min(1).max(100) });
const resource = project.extend({ id: z.string().uuid() });
const workspace = z.object({ workspaceId: z.string().min(1).max(100) });
const title = z.string().trim().min(1).max(250);
const task = z.strictObject({ title, team_id: z.string().min(1).max(100), column_id: z.string().min(1).max(100),
  description: z.string().trim().max(5000).optional() });
const importBody = z.strictObject({ tasks: z.array(task).min(1).max(importTaskLimit) });
const recurrence = task.omit({ description: true }).extend({
  interval_days: z.number().int().min(1).max(365), next_run_at: z.iso.datetime({ offset: true }),
});
const auditQuery = z.object({
  limit: z.coerce.number().int().min(1).max(auditPageLimit).default(auditPageLimit),
  before: z.string().regex(/^\d{1,13}:[\da-fA-F]{24}$/).optional(),
});
const auditEvent = z.object({
  event_id: z.string(),
  project_id: z.string().optional(),
  type: z.string(),
  actor_id: z.string(),
  resource_id: z.string(),
  occurred_at: z.iso.datetime(),
});
const keyBody = z.object({ name: z.string().trim().min(1).max(100) });
const hookBody = z.object({ url: z.url().max(2048) });
const tags = ["Integrations"];
const response = { 200: successSchema(z.unknown()), ...errorResponses(401, 403, 404, 409, 422, 429, 500) };
const actor = (request: FastifyRequest) => {
  if (!request.authMember) throw new AppError(401, "unauthorized", "Unauthorized");
  return request.authMember;
};

export function registerIntegrationRoutes(app: FastifyInstance): void {
  const preHandler = makeAuthenticate(identityController.findMemberById);
  const root = "/api/v1/projects/:projectId";
  app.get(`${root}/integrations`, {
    preHandler, schema: { tags, params: project, response },
  }, async (request) => ok(await integrations.list(actor(request), project.parse(request.params).projectId)));
  app.post(`${root}/integrations/keys`, {
    preHandler, schema: { tags, params: project, body: keyBody, response },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    return ok(await integrations.createKey(actor(request), project.parse(request.params).projectId, keyBody.parse(request.body).name));
  });
  app.post(`${root}/integrations/webhooks`, {
    preHandler, schema: { tags, params: project, body: hookBody, response },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    return ok(await integrations.createHook(actor(request), project.parse(request.params).projectId, hookBody.parse(request.body).url));
  });
  app.post(`${root}/integrations/recurrences`, {
    preHandler, schema: { tags, summary: "Schedule a recurring task on the primary board", params: project, body: recurrence, response },
  }, async (request) => ok(await integrations.createRecurrence(actor(request), project.parse(request.params).projectId, recurrence.parse(request.body))));
  for (const kind of ["keys", "webhooks", "recurrences"] as const) {
    app.delete(`${root}/integrations/${kind}/:id`, {
      preHandler, schema: { tags, params: resource, response },
    }, async (request) => {
      const { projectId, id } = resource.parse(request.params);
      return ok(await integrations.remove(actor(request), projectId, kind, id));
    });
  }
  app.get(`${root}/export`, {
    preHandler, schema: { tags, summary: "Export a project snapshot and the primary-board task import subset", params: project, response },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    return ok(await integrations.exportProject(actor(request), project.parse(request.params).projectId));
  });
  app.post(`${root}/import`, {
    preHandler,
    bodyLimit: 512_000,
    schema: {
      tags, params: project, body: importBody, response,
      summary: "Import top-level tasks into the destination project's primary board",
      description: "Send the tasks list only. Each row needs active team and primary-board column IDs in the destination. Identical rows in the same order are safe to retry as the same member.",
    },
  }, async (request) => ok(await integrations.importTasks(actor(request), project.parse(request.params).projectId,
    importBody.parse(request.body).tasks.map((item) => ({ ...item, ...(item.description === undefined ? { description: "" } : { description: item.description }) })))));
  app.get("/api/v1/public/project", {
    config: { rateLimit: { max: 60, timeWindow: "1 minute" } }, schema: { tags, response },
  }, async (request, reply) => {
    const token = request.headers.authorization;
    if (!token || !/^Bearer vynzo_[A-Za-z0-9_-]{43}$/.test(token)) throw new AppError(401, "unauthorized", "Invalid API key");
    reply.header("Cache-Control", "no-store");
    return ok(await integrations.publicExport(token.slice(7)));
  });
  app.get("/api/v1/workspaces/:workspaceId/audit", {
    preHandler,
    schema: {
      tags, params: workspace, querystring: auditQuery,
      summary: "Export workspace audit activity",
      description: `Returns up to ${auditPageLimit} events, newest first. Follow the next Link header for older entries.`,
      response: { ...response, 200: successSchema(z.array(auditEvent)) },
    },
  }, async (request, reply) => {
    const { workspaceId } = workspace.parse(request.params);
    const { limit, before } = auditQuery.parse(request.query);
    const [timestamp, id] = before?.split(":") ?? [];
    const cursor = timestamp && id ? { occurredAt: new Date(Number(timestamp)), id: new Types.ObjectId(id) } : undefined;
    const page = await integrations.audit(actor(request), workspaceId, limit, cursor);
    reply.header("Cache-Control", "no-store");
    if (page.next) {
      const query = new URLSearchParams({ limit: String(limit), before: page.next });
      reply.header("Link", `</api/v1/workspaces/${encodeURIComponent(workspaceId)}/audit?${query}>; rel="next"`);
      reply.header("Access-Control-Expose-Headers", "Link");
    }
    return ok(page.rows);
  });
}
