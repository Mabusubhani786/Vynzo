import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { makeAuthenticate } from "../../shared/auth/authenticate.ts";
import { AppError } from "../../shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "../../shared/utils/response.ts";
import * as service from "./service.ts";
import type { DomainRepository } from "./types.ts";
import type { WorkspaceRepository } from "../workspace/types.ts";

const anyData = successSchema(z.any());
const anyList = successSchema(z.array(z.any()));
const messageResponse = successSchema(z.null());

const idParam = (name: string) => z.object({ [name]: z.string().min(1) });

const actorOf = (request: { authUser?: { user_id: string; email: string } }) => {
  if (!request.authUser) throw new AppError(401, "unauthorized", "Unauthorized");
  return { user_id: request.authUser.user_id, email: request.authUser.email };
};

export const registerDomainRoutes = (
  server: FastifyInstance,
  domainRepo: DomainRepository,
  workspaceRepo: WorkspaceRepository,
  findUserById: (id: string) => Promise<{ user_id: string; email: string } | null>,
): void => {
  const authenticate = { preHandler: makeAuthenticate(findUserById as never) };

  server.post(
    "/api/v1/workspaces/:workspaceId/projects",
    {
      ...authenticate,
      schema: {
        tags: ["Project"],
        summary: "Create a project with initial team and board",
        params: idParam("workspaceId"),
        body: z.object({
          name: z.string().trim().min(1).max(150),
          initial_team_name: z.string().trim().min(1).max(100),
          description: z.string().trim().max(500).optional(),
        }),
        response: { 201: anyData, ...errorResponses(401, 403, 404, 422, 500) },
      },
    },
    async (request, reply) => {
      const params = request.params as { workspaceId: string };
      const body = request.body as { name: string; initial_team_name: string; description?: string };
      const result = await service.createProject(domainRepo, workspaceRepo, actorOf(request), {
        workspace_id: params.workspaceId,
        ...body,
      });
      return reply.code(201).send(ok(result));
    },
  );

  server.get(
    "/api/v1/workspaces/:workspaceId/projects",
    {
      ...authenticate,
      schema: {
        tags: ["Project"],
        summary: "List workspace projects",
        params: idParam("workspaceId"),
        response: { 200: anyList, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.listProjects(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { workspaceId: string }).workspaceId,
        ),
      ),
  );

  server.get(
    "/api/v1/projects/:projectId",
    {
      ...authenticate,
      schema: {
        tags: ["Project"],
        summary: "Get project detail",
        params: idParam("projectId"),
        response: { 200: anyData, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.getProject(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { projectId: string }).projectId,
        ),
      ),
  );

  server.patch(
    "/api/v1/projects/:projectId",
    {
      ...authenticate,
      schema: {
        tags: ["Project"],
        summary: "Update a project",
        params: idParam("projectId"),
        body: z.object({ name: z.string().min(1).optional(), description: z.string().optional() }),
        response: { 200: anyData, ...errorResponses(401, 403, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.updateProject(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { projectId: string }).projectId,
          request.body as { name?: string; description?: string },
        ),
      ),
  );

  server.get(
    "/api/v1/projects/:projectId/board",
    {
      ...authenticate,
      schema: {
        tags: ["Board"],
        summary: "Get board snapshot",
        params: idParam("projectId"),
        response: { 200: anyData, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.getBoard(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { projectId: string }).projectId,
        ),
      ),
  );

  server.post(
    "/api/v1/projects/:projectId/columns",
    {
      ...authenticate,
      schema: {
        tags: ["Board"],
        summary: "Create a column",
        params: idParam("projectId"),
        body: z.object({ name: z.string().trim().min(1) }),
        response: { 201: anyData, ...errorResponses(401, 403, 404, 500) },
      },
    },
    async (request, reply) => {
      const result = await service.createColumn(
        domainRepo,
        workspaceRepo,
        actorOf(request),
        (request.params as { projectId: string }).projectId,
        (request.body as { name: string }).name,
      );
      return reply.code(201).send(ok(result));
    },
  );

  server.delete(
    "/api/v1/columns/:columnId",
    {
      ...authenticate,
      schema: {
        tags: ["Board"],
        summary: "Delete an empty column",
        params: idParam("columnId"),
        response: { 200: messageResponse, ...errorResponses(401, 403, 404, 409, 500) },
      },
    },
    async (request) => {
      await service.deleteColumn(
        domainRepo,
        workspaceRepo,
        actorOf(request),
        (request.params as { columnId: string }).columnId,
      );
      return ok(null);
    },
  );

  server.get(
    "/api/v1/workspaces/:workspaceId/teams",
    {
      ...authenticate,
      schema: {
        tags: ["Team"],
        summary: "List workspace teams",
        params: idParam("workspaceId"),
        response: { 200: anyList, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.listTeams(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { workspaceId: string }).workspaceId,
        ),
      ),
  );

  server.post(
    "/api/v1/workspaces/:workspaceId/teams",
    {
      ...authenticate,
      schema: {
        tags: ["Team"],
        summary: "Create a team",
        params: idParam("workspaceId"),
        body: z.object({ name: z.string().trim().min(1) }),
        response: { 201: anyData, ...errorResponses(401, 404, 500) },
      },
    },
    async (request, reply) => {
      const result = await service.createTeam(
        domainRepo,
        workspaceRepo,
        actorOf(request),
        (request.params as { workspaceId: string }).workspaceId,
        (request.body as { name: string }).name,
      );
      return reply.code(201).send(ok(result));
    },
  );

  server.post(
    "/api/v1/teams/:teamId/members",
    {
      ...authenticate,
      schema: {
        tags: ["Team"],
        summary: "Add a team member",
        params: idParam("teamId"),
        body: z.object({
          user_id: z.string().min(1),
          role: z.enum(["TEAM_LEAD", "TEAM_MEMBER"]).default("TEAM_MEMBER"),
        }),
        response: { 200: anyData, ...errorResponses(401, 404, 422, 500) },
      },
    },
    async (request) => {
      const body = request.body as { user_id: string; role: "TEAM_LEAD" | "TEAM_MEMBER" };
      return ok(
        await service.addTeamMember(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { teamId: string }).teamId,
          body.user_id,
          body.role ?? "TEAM_MEMBER",
        ),
      );
    },
  );

  server.get(
    "/api/v1/projects/:projectId/teams",
    {
      ...authenticate,
      schema: {
        tags: ["Team"],
        summary: "List project teams",
        params: idParam("projectId"),
        response: { 200: anyList, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.projectTeams(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { projectId: string }).projectId,
        ),
      ),
  );

  server.post(
    "/api/v1/projects/:projectId/teams",
    {
      ...authenticate,
      schema: {
        tags: ["Team"],
        summary: "Associate a team with a project",
        params: idParam("projectId"),
        body: z.object({ team_id: z.string().min(1) }),
        response: { 200: anyData, ...errorResponses(401, 403, 404, 422, 500) },
      },
    },
    async (request) =>
      ok(
        await service.associateTeam(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { projectId: string }).projectId,
          (request.body as { team_id: string }).team_id,
        ),
      ),
  );

  server.post(
    "/api/v1/projects/:projectId/tasks",
    {
      ...authenticate,
      schema: {
        tags: ["Task"],
        summary: "Create a task with a required team",
        params: idParam("projectId"),
        body: z.object({
          column_id: z.string().min(1),
          team_id: z.string().min(1),
          title: z.string().trim().min(1),
          description: z.string().optional(),
          priority: z.enum(["low", "medium", "high", "critical"]).optional(),
          assignee_id: z.string().optional(),
        }),
        response: { 201: anyData, ...errorResponses(401, 403, 404, 422, 500) },
      },
    },
    async (request, reply) => {
      const body = request.body as {
        column_id: string;
        team_id: string;
        title: string;
        description?: string;
        priority?: "low" | "medium" | "high" | "critical";
        assignee_id?: string;
      };
      const result = await service.createTask(
        domainRepo,
        workspaceRepo,
        actorOf(request),
        (request.params as { projectId: string }).projectId,
        body,
      );
      return reply.code(201).send(ok(result));
    },
  );

  server.get(
    "/api/v1/projects/:projectId/tasks",
    {
      ...authenticate,
      schema: {
        tags: ["Task"],
        summary: "List project tasks",
        params: idParam("projectId"),
        response: { 200: anyList, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.listTasks(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { projectId: string }).projectId,
        ),
      ),
  );

  server.get(
    "/api/v1/tasks/:taskId",
    {
      ...authenticate,
      schema: {
        tags: ["Task"],
        summary: "Get task detail",
        params: idParam("taskId"),
        response: { 200: anyData, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) => {
      const task = await domainRepo.findTask((request.params as { taskId: string }).taskId);
      if (!task || task.deleted_at) throw new AppError(404, "not_found", "Task not found");
      await service.getProject(domainRepo, workspaceRepo, actorOf(request), task.project_id);
      return ok(task);
    },
  );

  server.patch(
    "/api/v1/tasks/:taskId",
    {
      ...authenticate,
      schema: {
        tags: ["Task"],
        summary: "Update a task",
        params: idParam("taskId"),
        body: z.object({
          title: z.string().min(1).optional(),
          description: z.string().optional(),
          team_id: z.string().optional(),
          assignee_id: z.string().optional(),
          column_id: z.string().optional(),
          position: z.number().optional(),
          expected_version: z.number().int(),
        }),
        response: { 200: anyData, ...errorResponses(401, 403, 404, 409, 422, 500) },
      },
    },
    async (request) =>
      ok(
        await service.updateTask(
          domainRepo,
          workspaceRepo,
          actorOf(request),
          (request.params as { taskId: string }).taskId,
          request.body as { expected_version: number } & Record<string, unknown>,
        ),
      ),
  );

  server.delete(
    "/api/v1/tasks/:taskId",
    {
      ...authenticate,
      schema: {
        tags: ["Task"],
        summary: "Delete a task",
        params: idParam("taskId"),
        response: { 200: messageResponse, ...errorResponses(401, 403, 404, 500) },
      },
    },
    async (request) => {
      await service.deleteTask(
        domainRepo,
        workspaceRepo,
        actorOf(request),
        (request.params as { taskId: string }).taskId,
      );
      return ok(null);
    },
  );
};
