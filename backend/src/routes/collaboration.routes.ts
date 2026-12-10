import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { collaboration, inboxPageSize } from "@/controllers/collaboration.controller.ts";
import identityController from "@/controllers/identity.controller.ts";
import { makeAuthenticate } from "@/shared/auth/authenticate.ts";
import { AppError } from "@/shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "@/shared/utils/response.ts";

const taskParam = z.object({ taskId: z.string().min(1).max(100) });
const commentParam = taskParam.extend({ commentId: z.string().uuid() });
const projectParam = z.object({ projectId: z.string().min(1).max(100) });
const notificationParam = z.object({ notificationId: z.string().uuid() });
const cursor = z.object({ before: z.string().regex(/^[a-f\d]{24}$/i).optional() });
const commentBody = z.object({ content: z.string().trim().min(1).max(5000) });
const dashboardQuery = z.object({
  today: z.iso.date().describe("Calendar date for overdue comparisons. Defaults to the current UTC date.").optional(),
});
const count = z.number().int().nonnegative();
const activity = z.looseObject({
  id: z.string(),
  event_id: z.string(),
  project_id: z.string().optional(),
  workspace_id: z.string().optional(),
  type: z.string(),
  actor_id: z.string(),
  actor_name: z.string(),
  resource_id: z.string(),
  resource: z.object({ kind: z.string(), label: z.string(), available: z.boolean() }),
  occurred_at: z.iso.datetime(),
});
const dashboard = z.looseObject({
  taskCount: count,
  completedCount: count,
  overdueCount: count,
  dueDateCutoff: z.iso.date(),
  statusBuckets: z.array(z.object({
    project_id: z.string(), board_id: z.string(), column_id: z.string(), name: z.string(),
    completed: z.boolean(), count,
  })),
});
const noticeBase = z.object({
  id: z.string(),
  notification_id: z.string(),
  member_id: z.string(),
  event_id: z.string(),
  workspace_id: z.string(),
  title: z.string(),
  read_at: z.iso.datetime().nullable(),
  created_date: z.iso.datetime(),
  updated_date: z.iso.datetime().optional(),
});
const notice = z.discriminatedUnion("kind", [
  noticeBase.extend({ kind: z.literal("task"), project_id: z.string(), task_id: z.string() }),
  noticeBase.extend({ kind: z.literal("workspace_invitation"), invitation_id: z.string() }),
  noticeBase.extend({ kind: z.literal("team_invitation"), invitation_id: z.string(), project_id: z.string(), team_id: z.string() }),
]);
const response = { 200: successSchema(z.unknown()), ...errorResponses(401, 403, 404, 422, 500) };
const actor = (request: FastifyRequest) => {
  if (!request.authMember) throw new AppError(401, "unauthorized", "Unauthorized");
  return request.authMember;
};

export function registerCollaborationRoutes(app: FastifyInstance): void {
  const preHandler = makeAuthenticate(identityController.findMemberById);
  app.get("/api/v1/tasks/:taskId/comments", {
    preHandler, schema: { tags: ["Collaboration"], params: taskParam, querystring: cursor, response },
  }, async (request) => ok(await collaboration.comments(actor(request), taskParam.parse(request.params).taskId, cursor.parse(request.query).before)));
  app.post("/api/v1/tasks/:taskId/comments", {
    preHandler, schema: { tags: ["Collaboration"], params: taskParam, body: commentBody, response },
  }, async (request) => ok(await collaboration.addComment(actor(request), taskParam.parse(request.params).taskId, commentBody.parse(request.body).content)));
  app.patch("/api/v1/tasks/:taskId/comments/:commentId", {
    preHandler, schema: { tags: ["Collaboration"], params: commentParam, body: commentBody, response },
  }, async (request) => {
    const { taskId, commentId } = commentParam.parse(request.params);
    return ok(await collaboration.changeComment(actor(request), taskId, commentId, commentBody.parse(request.body).content));
  });
  app.delete("/api/v1/tasks/:taskId/comments/:commentId", {
    preHandler, schema: { tags: ["Collaboration"], params: commentParam, response },
  }, async (request) => {
    const { taskId, commentId } = commentParam.parse(request.params);
    return ok(await collaboration.changeComment(actor(request), taskId, commentId));
  });
  app.get("/api/v1/projects/:projectId/activity", {
    preHandler, schema: { tags: ["Collaboration"], params: projectParam, querystring: cursor,
      response: { ...response, 200: successSchema(z.array(activity)) } },
  }, async (request) => ok(await collaboration.activity(actor(request), projectParam.parse(request.params).projectId, cursor.parse(request.query).before)));
  app.get("/api/v1/notifications", {
    preHandler, schema: {
      tags: ["Collaboration"], querystring: cursor,
      description: `Scans up to ${inboxPageSize} of the caller's notices. Follow the next Link header even if access filtering leaves the page empty.`,
      response: { ...response, 200: successSchema(z.array(notice)) },
    },
  }, async (request, reply) => {
    const { notices, next } = await collaboration.notifications(actor(request), cursor.parse(request.query).before);
    reply.header("Cache-Control", "no-store");
    if (next) reply.header("Link", `</api/v1/notifications?before=${next}>; rel="next"`);
    return ok(notices);
  });
  app.patch("/api/v1/notifications/:notificationId/read", {
    preHandler, schema: { tags: ["Collaboration"], params: notificationParam, response },
  }, async (request) => ok(await collaboration.readNotification(actor(request), notificationParam.parse(request.params).notificationId)));
  app.get("/api/v1/dashboard", {
    preHandler, schema: { tags: ["Dashboard"], querystring: dashboardQuery,
      response: { ...response, 200: successSchema(dashboard) } },
  }, async (request) => {
    const { today } = dashboardQuery.parse(request.query);
    return ok(await collaboration.dashboard(actor(request), today ? new Date(`${today}T00:00:00.000Z`) : undefined));
  });
}
