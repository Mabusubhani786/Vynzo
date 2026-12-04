import type { FastifyInstance, FastifyRequest } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import domainController from "@/controllers/domain.controller.ts";
import identityController from "@/controllers/identity.controller.ts";
import { formatProjectWorkloadCsv, getProjectPlanning, getProjectWorkload, updateProjectPlanning } from "@/controllers/planning.controller.ts";
import { planSchema, planningUpdate } from "@/controllers/planning.contract.ts";
import {
  productivityController,
  requireProductivityTask,
} from "@/controllers/productivity.controller.ts";
import { maxAttachmentEncodingLength } from "@/controllers/productivity.rules.ts";
import { listMentionableMembers } from "@/controllers/productivity.notifications.ts";
import { makeAuthenticate } from "@/shared/auth/authenticate.ts";
import { AppError } from "@/shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "@/shared/utils/response.ts";

const id = z.string().min(1).max(100);
const title = z.string().trim().min(1).max(200);
const priorities = z.enum(["low", "medium", "high", "critical"]);
const taskParam = z.object({ taskId: id });
const itemParams = taskParam.extend({ itemId: id });
const attachmentParams = taskParam.extend({ attachmentId: id });
const projectParam = z.object({ projectId: id });
const workloadQuery = z.strictObject({ sprint_id: id.optional() });
const workloadReport = z.object({
  revision: z.number().int().nonnegative(),
  sprint_id: id.nullable(),
  rows: z.array(z.object({
    team_id: id,
    name: z.string(),
    total: z.number().int().nonnegative(),
    completed: z.number().int().nonnegative(),
    open_hours: z.number().int().nonnegative(),
    unestimated: z.number().int().nonnegative(),
    capacity_hours: z.number().int().nonnegative().nullable(),
  })),
});
const viewParams = projectParam.extend({ viewId: id });
const errors = errorResponses(400, 401, 403, 404, 409, 413, 422, 429, 500);
const task = z.any();
const checklistItem = z.object({ item_id: id, title, done: z.boolean() });
const attachment = z.object({
  attachment_id: id,
  name: z.string(),
  content_type: z.string(),
  size: z.number().int(),
  can_delete: z.boolean(),
});
const filters = z.strictObject({
  q: z.string().trim().max(200).optional(),
  team_id: id.optional(),
  column_id: id.optional(),
  priority: priorities.optional(),
  assignee_id: id.optional(),
  due: z.enum(["overdue", "scheduled", "unscheduled"]).optional(),
});
const viewInput = z.strictObject({ name: z.string().trim().min(1).max(100), filters });
const savedView = viewInput.extend({ view_id: id });
const tags = ["Project Productivity"];

const actorOf = (request: FastifyRequest) => {
  if (!request.authMember) throw new AppError(401, "unauthorized", "Unauthorized");
  return { member_id: request.authMember.member_id, email: request.authMember.email };
};

export function registerProductivityRoutes(app: FastifyInstance): void {
  const server = app.withTypeProvider<ZodTypeProvider>();
  const preHandler = makeAuthenticate(identityController.findMemberById);

  server.get("/api/v1/projects/:projectId/mentionable-members", {
    preHandler,
    schema: {
      tags,
      params: projectParam,
      response: { 200: successSchema(z.array(z.object({ member_id: id, name: z.string() }))), ...errors },
    },
  }, async (request) => ok(await listMentionableMembers(actorOf(request), request.params.projectId)));

  server.get("/api/v1/projects/:projectId/planning", {
    preHandler,
    schema: {
      tags, params: projectParam,
      response: { 200: successSchema(z.object({
        plan: planSchema,
        columns: z.array(z.object({ column_id: id, name: z.string(), is_done: z.boolean() })),
        tasks: z.array(z.object({
          task_id: id,
          board_id: id,
          parent_task_id: id.optional(),
          title: z.string(),
          team_id: id,
          assignee_id: id.optional(),
          column_id: id,
          priority: priorities,
          start_date: z.iso.datetime().nullable(),
          due_date: z.iso.datetime().nullable(),
        })),
      })), ...errors },
    },
  }, async (request) => ok(await getProjectPlanning(actorOf(request), request.params.projectId)));

  server.get("/api/v1/projects/:projectId/planning/workload", {
    preHandler,
    schema: {
      tags, params: projectParam, querystring: workloadQuery,
      response: { 200: successSchema(workloadReport), ...errors },
    },
  }, async (request) => ok(await getProjectWorkload(
    actorOf(request), request.params.projectId, request.query.sprint_id,
  )));

  server.get("/api/v1/projects/:projectId/planning/workload.csv", {
    preHandler,
    schema: {
      tags, params: projectParam, querystring: workloadQuery,
      response: {
        200: {
          description: "Project workload report in CSV format",
          content: { "text/csv": { schema: z.string() } },
        },
        ...errors,
      },
    },
  }, async (request, reply) => {
    const report = await getProjectWorkload(actorOf(request), request.params.projectId, request.query.sprint_id);
    return reply.type("text/csv; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="project-workload.csv"')
      .header("Cache-Control", "private, no-store")
      .send(formatProjectWorkloadCsv(report));
  });

  server.patch("/api/v1/projects/:projectId/planning", {
    preHandler,
    schema: {
      tags, params: projectParam, body: planningUpdate,
      response: { 200: successSchema(planSchema), ...errors },
    },
  }, async (request) => ok(await updateProjectPlanning(
    actorOf(request), request.params.projectId, request.body.expected_revision, request.body.change,
  )));

  server.get("/api/v1/tasks/:taskId/subtasks", {
    preHandler,
    schema: { tags, params: taskParam, response: { 200: successSchema(z.array(task)), ...errors } },
  }, async (request) => {
    const actor = actorOf(request);
    const parent = await requireProductivityTask(actor, request.params.taskId);
    const tasks = await domainController.listTasks(actor, parent.project_id);
    return ok(tasks.filter((candidate) => candidate.parent_task_id === parent.task_id));
  });

  server.post("/api/v1/tasks/:taskId/subtasks", {
    preHandler,
    schema: {
      tags,
      params: taskParam,
      body: z.strictObject({
        title,
        team_id: id,
        column_id: id.optional(),
        priority: priorities.optional(),
        assignee_id: id.optional(),
        due_date: z.iso.date().optional(),
      }),
      response: { 201: successSchema(task), ...errors },
    },
  }, async (request, reply) => {
    const actor = actorOf(request);
    const parent = await requireProductivityTask(actor, request.params.taskId, true);
    if (parent.parent_task_id) {
      throw new AppError(422, "validation_error", "Subtasks can only be one level deep");
    }
    const { due_date, column_id, priority, assignee_id, ...input } = request.body;
    const child = await domainController.createTask(actor, parent.project_id, {
      ...input,
      column_id: column_id ?? parent.column_id,
      parent_task_id: parent.task_id,
      ...(priority ? { priority } : {}),
      ...(assignee_id ? { assignee_id } : {}),
      ...(due_date ? { due_date: new Date(due_date) } : {}),
    });
    return reply.code(201).send(ok(child));
  });

  server.get("/api/v1/tasks/:taskId/checklist", {
    preHandler,
    schema: {
      tags, params: taskParam, response: { 200: successSchema(z.array(checklistItem)), ...errors },
    },
  }, async (request) => ok(await productivityController.listChecklist(actorOf(request), request.params.taskId)));

  server.post("/api/v1/tasks/:taskId/checklist", {
    preHandler,
    schema: {
      tags,
      params: taskParam,
      body: z.strictObject({ title }),
      response: { 201: successSchema(checklistItem), ...errors },
    },
  }, async (request, reply) => reply.code(201).send(ok(await productivityController.createChecklistItem(
    actorOf(request), request.params.taskId, request.body.title,
  ))));

  server.patch("/api/v1/tasks/:taskId/checklist/:itemId", {
    preHandler,
    schema: {
      tags,
      params: itemParams,
      body: z.strictObject({ title: title.optional(), done: z.boolean().optional() })
        .refine((change) => change.title !== undefined || change.done !== undefined),
      response: { 200: successSchema(checklistItem), ...errors },
    },
  }, async (request) => ok(await productivityController.updateChecklistItem(
    actorOf(request), request.params.taskId, request.params.itemId, request.body,
  )));

  server.delete("/api/v1/tasks/:taskId/checklist/:itemId", {
    preHandler,
    schema: { tags, params: itemParams, response: { 200: successSchema(z.null()), ...errors } },
  }, async (request) => {
    await productivityController.deleteChecklistItem(actorOf(request), request.params.taskId, request.params.itemId);
    return ok(null);
  });

  server.get("/api/v1/tasks/:taskId/attachments", {
    preHandler,
    schema: {
      tags, params: taskParam, response: { 200: successSchema(z.array(attachment)), ...errors },
    },
  }, async (request) => ok(await productivityController.listAttachments(actorOf(request), request.params.taskId)));

  server.post("/api/v1/tasks/:taskId/attachments", {
    preHandler,
    bodyLimit: maxAttachmentEncodingLength + 4096,
    config: { rateLimit: { max: 15, timeWindow: "1 minute" } },
    schema: {
      tags,
      params: taskParam,
      body: z.strictObject({
        name: z.string().min(1).max(180),
        content_type: z.enum(["application/pdf", "image/png", "image/jpeg"]),
        data: z.string().min(1).max(maxAttachmentEncodingLength),
      }),
      response: { 201: successSchema(attachment), ...errors },
    },
  }, async (request, reply) => reply.code(201).send(ok(await productivityController.addAttachment(
    actorOf(request), request.params.taskId, request.body,
  ))));

  app.get<{ Params: z.infer<typeof attachmentParams> }>("/api/v1/tasks/:taskId/attachments/:attachmentId", {
    preHandler,
    schema: { tags, params: attachmentParams, response: errors },
  }, async (request, reply) => {
    const file = await productivityController.downloadAttachment(
      actorOf(request), request.params.taskId, request.params.attachmentId,
    );
    const filename = encodeURIComponent(file.name.toWellFormed()).replace(
      /['()*]/g, (character) => "%" + character.charCodeAt(0).toString(16).toUpperCase(),
    );
    return reply.type("application/octet-stream")
      .header("Content-Disposition", "attachment; filename*=UTF-8''" + filename)
      .header("Cache-Control", "private, no-store")
      .header("X-Content-Type-Options", "nosniff")
      .send(file.bytes);
  });

  server.delete("/api/v1/tasks/:taskId/attachments/:attachmentId", {
    preHandler,
    schema: { tags, params: attachmentParams, response: { 200: successSchema(z.null()), ...errors } },
  }, async (request) => {
    await productivityController.removeAttachment(actorOf(request), request.params.taskId, request.params.attachmentId);
    return ok(null);
  });

  server.get("/api/v1/projects/:projectId/saved-views", {
    preHandler,
    schema: { tags, params: projectParam, response: { 200: successSchema(z.array(savedView)), ...errors } },
  }, async (request) => ok(await productivityController.listViews(actorOf(request), request.params.projectId)));

  server.post("/api/v1/projects/:projectId/saved-views", {
    preHandler,
    schema: {
      tags, params: projectParam, body: viewInput, response: { 201: successSchema(savedView), ...errors },
    },
  }, async (request, reply) => reply.code(201).send(ok(await productivityController.createView(
    actorOf(request), request.params.projectId, request.body.name, request.body.filters,
  ))));

  server.patch("/api/v1/projects/:projectId/saved-views/:viewId", {
    preHandler,
    schema: {
      tags, params: viewParams, body: viewInput, response: { 200: successSchema(savedView), ...errors },
    },
  }, async (request) => ok(await productivityController.updateView(
    actorOf(request), request.params.projectId, request.params.viewId, request.body.name, request.body.filters,
  )));

  server.delete("/api/v1/projects/:projectId/saved-views/:viewId", {
    preHandler,
    schema: { tags, params: viewParams, response: { 200: successSchema(z.null()), ...errors } },
  }, async (request) => {
    await productivityController.deleteView(actorOf(request), request.params.projectId, request.params.viewId);
    return ok(null);
  });
}
