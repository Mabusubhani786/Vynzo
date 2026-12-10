import type { FastifyInstance, FastifyRequest } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { collaboration } from "@/controllers/collaboration.controller.ts";
import domainController from "@/controllers/domain.controller.ts";
import { teamInvitations } from "@/controllers/team-invitation.controller.ts";
import identityController from "@/controllers/identity.controller.ts";
import { projectPermissions } from "@/schemas/types/project.types.ts";
import { makeAuthenticate } from "@/shared/auth/authenticate.ts";
import { AppError } from "@/shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "@/shared/utils/response.ts";

const errors = errorResponses(401, 403, 404, 409, 422, 500);
const data = { 200: successSchema(z.any()), ...errors };
const list = { 200: successSchema(z.array(z.any())), ...errors };
const created = { 201: successSchema(z.any()), ...errors };
const empty = { 200: successSchema(z.null()), ...errors };
const id = z.string().min(1).max(200);
const workspaceParams = z.object({ workspaceId: id });
const projectParams = z.object({ projectId: id });
const columnParams = z.object({ columnId: id });
const taskParams = z.object({ taskId: id });
const teamParams = z.object({ teamId: id });
const name = z.string().trim().min(1).max(150);
const description = z.string().trim().max(5000);
const date = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
const position = z.number().int().nonnegative();
const expected_version = z.number().int().positive();
const priority = z.enum(["low", "medium", "high", "critical"]);
const projectBody = z.object({
  name,
  description: description.optional(),
  visibility: z.enum(["private", "workspace"]).optional(),
  start_date: date.optional(),
  target_date: date.optional(),
});
const labelsSchema = z.array(z.string().trim().min(1).max(40).regex(/^[^\r\n]+$/)).max(12)
  .transform((labels) => [...new Set(labels)]);
const taskBody = z.object({
  title: z.string().trim().min(1).max(250),
  column_id: id,
  team_id: id,
  description: description.optional(),
  priority: priority.optional(),
  labels: labelsSchema.optional(),
  assignee_id: id.optional(),
  start_date: date.optional(),
  due_date: date.optional(),
});
const columnBody = z.object({ name, is_done: z.boolean().optional() }).strict();

function actorOf(request: FastifyRequest) {
  if (!request.authMember) throw new AppError(401, "unauthorized", "Unauthorized");
  return { member_id: request.authMember.member_id, email: request.authMember.email };
}

function dates<T extends { start_date?: string | null | undefined; due_date?: string | null | undefined }>({ start_date, due_date, ...body }: T) {
  return {
    ...body,
    ...(start_date !== undefined ? { start_date: start_date === null ? null : new Date(start_date) } : {}),
    ...(due_date !== undefined ? { due_date: due_date === null ? null : new Date(due_date) } : {}),
  };
}

export const registerDomainRoutes = (app: FastifyInstance): void => {
  const server = app.withTypeProvider<ZodTypeProvider>();
  const preHandler = makeAuthenticate(identityController.findMemberById);

  server.post("/api/v1/workspaces/:workspaceId/projects", {
    preHandler,
    schema: {
      tags: ["Project"], summary: "Create a project with its initial team and board",
      params: workspaceParams,
      body: projectBody.extend({ initial_team_name: name.optional(), initial_team_id: id.optional() }).strict()
        .refine((body) => Boolean(body.initial_team_id) !== Boolean(body.initial_team_name), "Choose exactly one initial team"),
      response: created,
    },
  }, async (request, reply) => {
    const { name, description, visibility, initial_team_name, initial_team_id, start_date, target_date } = request.body;
    const project = await domainController.createProject(actorOf(request), {
      workspace_id: request.params.workspaceId, name,
      ...(description !== undefined ? { description } : {}),
      ...(visibility !== undefined ? { visibility } : {}),
      ...(initial_team_name !== undefined ? { initial_team_name } : {}),
      ...(initial_team_id !== undefined ? { initial_team_id } : {}),
      ...(start_date ? { start_date: new Date(start_date) } : {}),
      ...(target_date ? { target_date: new Date(target_date) } : {}),
    });
    return reply.code(201).send(ok(project));
  });

  server.get("/api/v1/workspaces/:workspaceId/project-capabilities", {
    preHandler,
    schema: {
      tags: ["Project"], summary: "Get workspace project creation capability", params: workspaceParams,
      response: { 200: successSchema(z.object({ can_create: z.boolean() })), ...errors },
    },
  }, async (request) => ok({ can_create: await domainController.canCreateProject(actorOf(request), request.params.workspaceId) }));

  server.get("/api/v1/workspaces/:workspaceId/projects", {
    preHandler, schema: { tags: ["Project"], summary: "List workspace projects", params: workspaceParams, response: list },
  }, async (request) => ok(await domainController.listProjects(actorOf(request), request.params.workspaceId)));

  server.get("/api/v1/projects/:projectId", {
    preHandler, schema: { tags: ["Project"], summary: "Get project detail", params: projectParams, response: data },
  }, async (request) => ok(await domainController.getProject(actorOf(request), request.params.projectId)));

  server.get("/api/v1/projects/:projectId/overview", {
    preHandler,
    schema: { tags: ["Project"], summary: "Get project status, deadlines and recent activity", params: projectParams, response: data },
  }, async (request) => {
    const actor = actorOf(request);
    const { projectId } = request.params;
    const [overview, activity] = await Promise.all([domainController.projectOverview(actor, projectId), collaboration.activity(actor, projectId)]);
    return ok({ ...overview, activity: activity.slice(0, 5) });
  });

  server.get("/api/v1/workspaces/:workspaceId/teams/:teamId/work", {
    preHandler,
    schema: {
      tags: ["Team"], summary: "List permitted work and progress for a team", params: workspaceParams.extend({ teamId: id }),
      querystring: z.object({
        after: id.optional(), project: id.optional(), status: z.enum(["open", "done"]).optional(), assignee: id.optional(),
        due: z.enum(["overdue", "scheduled", "unscheduled"]).optional(),
      }), response: data,
    },
  }, async (request) => ok(await domainController.teamWork(
    actorOf(request), request.params.workspaceId, request.params.teamId, request.query,
  )));

  server.patch("/api/v1/projects/:projectId", {
    preHandler,
    schema: {
      tags: ["Project"], summary: "Update a project", params: projectParams,
      body: projectBody.partial().extend({ start_date: date.nullable().optional(), target_date: date.nullable().optional() }).strict(),
      response: data,
    },
  }, async (request) => {
    const { name, description, visibility, start_date, target_date } = request.body;
    return ok(await domainController.updateProject(actorOf(request), request.params.projectId, {
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(visibility !== undefined ? { visibility } : {}),
      ...(start_date !== undefined ? { start_date: start_date === null ? null : new Date(start_date) } : {}),
      ...(target_date !== undefined ? { target_date: target_date === null ? null : new Date(target_date) } : {}),
    }));
  });

  server.delete("/api/v1/projects/:projectId", {
    preHandler, schema: { tags: ["Project"], summary: "Archive a project", params: projectParams, response: data },
  }, async (request) => ok(await domainController.archiveProject(actorOf(request), request.params.projectId)));

  server.get("/api/v1/projects/:projectId/members", {
    preHandler, schema: { tags: ["Project"], summary: "List explicit project access grants", params: projectParams, response: list },
  }, async (request) => ok(await domainController.listProjectMembers(actorOf(request), request.params.projectId)));

  const projectMemberParams = projectParams.extend({ memberId: id });
  server.put("/api/v1/projects/:projectId/members/:memberId", {
    preHandler,
    schema: {
      tags: ["Project"], summary: "Grant explicit project access", params: projectMemberParams,
      body: z.object({ role: id }).strict(),
      response: empty,
    },
  }, async (request) => {
    await domainController.setProjectMember(actorOf(request), request.params.projectId, request.params.memberId, request.body.role);
    return ok(null);
  });

  server.delete("/api/v1/projects/:projectId/members/:memberId", {
    preHandler, schema: { tags: ["Project"], summary: "Revoke explicit project access", params: projectMemberParams, response: empty },
  }, async (request) => {
    await domainController.setProjectMember(actorOf(request), request.params.projectId, request.params.memberId, null);
    return ok(null);
  });

  server.get("/api/v1/projects/:projectId/board", {
    preHandler, schema: { tags: ["Board"], summary: "Get the primary board snapshot", params: projectParams, response: data },
  }, async (request) => ok(await domainController.getBoard(actorOf(request), request.params.projectId)));

  server.get("/api/v1/projects/:projectId/boards", {
    preHandler, schema: { tags: ["Board"], summary: "List project boards", params: projectParams, response: list },
  }, async (request) => ok(await domainController.listBoards(actorOf(request), request.params.projectId)));

  const boardParams = projectParams.extend({ boardId: id });
  const boardBody = z.object({ name }).strict();

  server.post("/api/v1/projects/:projectId/boards", {
    preHandler, schema: {
      tags: ["Board"], summary: "Create an additional board", params: projectParams, body: boardBody, response: created,
    },
  }, async (request, reply) => {
    const board = await domainController.saveBoard(actorOf(request), request.params.projectId, undefined, request.body.name);
    return reply.code(201).send(ok(board));
  });

  server.get("/api/v1/projects/:projectId/boards/:boardId", {
    preHandler, schema: { tags: ["Board"], summary: "Get a project board snapshot", params: boardParams, response: data },
  }, async (request) => ok(await domainController.getBoard(actorOf(request), request.params.projectId, request.params.boardId)));

  server.patch("/api/v1/projects/:projectId/boards/:boardId", {
    preHandler, schema: {
      tags: ["Board"], summary: "Rename an additional board", params: boardParams, body: boardBody, response: data,
    },
  }, async (request) => ok(await domainController.saveBoard(
    actorOf(request), request.params.projectId, request.params.boardId, request.body.name,
  )));

  server.delete("/api/v1/projects/:projectId/boards/:boardId", {
    preHandler, schema: { tags: ["Board"], summary: "Archive an empty additional board", params: boardParams, response: empty },
  }, async (request) => {
    await domainController.saveBoard(actorOf(request), request.params.projectId, request.params.boardId, null);
    return ok(null);
  });

  server.get("/api/v1/projects/:projectId/roles", {
    preHandler, schema: { tags: ["Project"], summary: "List custom project roles", params: projectParams, response: list },
  }, async (request) => ok(await domainController.listProjectRoles(actorOf(request), request.params.projectId)));

  const projectRoleParams = projectParams.extend({ roleId: id });
  const customRoleBody = z.object({
    name: z.string().trim().min(1).max(60),
    permissions: z.array(z.enum(projectPermissions)).max(projectPermissions.length),
  }).strict();

  server.post("/api/v1/projects/:projectId/roles", {
    preHandler, schema: {
      tags: ["Project"], summary: "Create a scoped role", params: projectParams, body: customRoleBody, response: created,
    },
  }, async (request, reply) => {
    const role = await domainController.saveProjectRole(actorOf(request), request.params.projectId, undefined, request.body);
    return reply.code(201).send(ok(role));
  });

  server.patch("/api/v1/projects/:projectId/roles/:roleId", {
    preHandler, schema: {
      tags: ["Project"], summary: "Update a scoped role", params: projectRoleParams, body: customRoleBody, response: data,
    },
  }, async (request) => ok(await domainController.saveProjectRole(
    actorOf(request), request.params.projectId, request.params.roleId, request.body,
  )));

  server.delete("/api/v1/projects/:projectId/roles/:roleId", {
    preHandler, schema: { tags: ["Project"], summary: "Delete an unassigned scoped role", params: projectRoleParams, response: empty },
  }, async (request) => {
    await domainController.saveProjectRole(actorOf(request), request.params.projectId, request.params.roleId, null);
    return ok(null);
  });

  server.post("/api/v1/projects/:projectId/columns", {
    preHandler,
    schema: {
      tags: ["Board"], summary: "Add a column", params: projectParams,
      body: columnBody.extend({ board_id: id.optional() }), response: created,
    },
  }, async (request, reply) => {
    const { name, is_done, board_id } = request.body;
    const column = await domainController.createColumn(actorOf(request), request.params.projectId, {
      name, ...(is_done !== undefined ? { is_done } : {}), ...(board_id ? { board_id } : {}),
    });
    return reply.code(201).send(ok(column));
  });

  server.patch("/api/v1/columns/:columnId", {
    preHandler,
    schema: {
      tags: ["Board"], summary: "Update a column", params: columnParams, body: columnBody.partial(), response: data,
    },
  }, async (request) => {
    const { name, is_done } = request.body;
    return ok(await domainController.changeColumn(actorOf(request), request.params.columnId, {
      ...(name !== undefined ? { name } : {}),
      ...(is_done !== undefined ? { is_done } : {}),
    }));
  });

  server.patch("/api/v1/columns/:columnId/reorder", {
    preHandler,
    schema: {
      tags: ["Board"], summary: "Reorder a column", params: columnParams,
      body: z.object({ position }).strict(), response: data,
    },
  }, async (request) => ok(await domainController.changeColumn(actorOf(request), request.params.columnId, request.body)));

  server.delete("/api/v1/columns/:columnId", {
    preHandler, schema: { tags: ["Board"], summary: "Delete an empty column", params: columnParams, response: empty },
  }, async (request) => {
    await domainController.changeColumn(actorOf(request), request.params.columnId, null);
    return ok(null);
  });

  server.get("/api/v1/workspaces/:workspaceId/teams", {
    preHandler, schema: { tags: ["Team"], summary: "List workspace teams", params: workspaceParams, response: list },
  }, async (request) => ok(await domainController.listTeams(actorOf(request), request.params.workspaceId)));

  server.post("/api/v1/workspaces/:workspaceId/teams", {
    preHandler,
    schema: {
      tags: ["Team"], summary: "Create a team", params: workspaceParams, body: z.object({ name, description: description.optional() }).strict(), response: created,
    },
  }, async (request, reply) => {
    const team = await domainController.createTeam(actorOf(request), request.params.workspaceId, request.body.name, request.body.description);
    return reply.code(201).send(ok(team));
  });

  server.patch("/api/v1/teams/:teamId", {
    preHandler,
    schema: {
      tags: ["Team"], summary: "Update a team", params: teamParams,
      body: z.object({ name: name.optional(), description: description.optional() }).strict(), response: data,
    },
  }, async (request) => {
    const { name, description } = request.body;
    return ok(await domainController.updateTeam(actorOf(request), request.params.teamId, {
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
    }));
  });

  server.delete("/api/v1/teams/:teamId", {
    preHandler, schema: { tags: ["Team"], summary: "Archive a team", params: teamParams, response: data },
  }, async (request) => ok(await domainController.updateTeam(actorOf(request), request.params.teamId, null)));

  server.post("/api/v1/teams/:teamId/members", {
    preHandler,
    schema: {
      tags: ["Team"], summary: "Add or update a team member", params: teamParams,
      body: z.object({ member_id: id, role: z.enum(["TEAM_LEAD", "TEAM_MEMBER"]).default("TEAM_MEMBER") }).strict(),
      response: data,
    },
  }, async (request) => ok(await domainController.addTeamMember(
    actorOf(request), request.params.teamId, request.body.member_id, request.body.role,
  )));

  server.delete("/api/v1/teams/:teamId/members/:memberId", {
    preHandler,
    schema: { tags: ["Team"], summary: "Remove a team member", params: teamParams.extend({ memberId: id }), response: data },
  }, async (request) => ok(await domainController.removeTeamMember(actorOf(request), request.params.teamId, request.params.memberId)));

  server.get("/api/v1/projects/:projectId/teams", {
    preHandler, schema: { tags: ["Team"], summary: "List project teams", params: projectParams, response: list },
  }, async (request) => ok(await domainController.projectTeams(actorOf(request), request.params.projectId)));

  server.post("/api/v1/projects/:projectId/teams", {
    preHandler,
    schema: {
      tags: ["Team"], summary: "Create or associate a project team", params: projectParams,
      body: z.union([z.object({ team_id: id }).strict(), z.object({ name, description: description.optional() }).strict()]),
      response: data,
    },
  }, async (request) => {
    const { projectId } = request.params;
    const input = request.body;
    return ok("team_id" in input
      ? await domainController.associateTeam(actorOf(request), projectId, input.team_id)
      : await domainController.createProjectTeam(actorOf(request), projectId, input.name, input.description));
  });

  const projectTeamParams = projectParams.extend({ teamId: id });
  const projectTeamInvitations = "/api/v1/projects/:projectId/teams/:teamId/invitations";

  server.get(projectTeamInvitations, {
    preHandler,
    schema: { tags: ["Team"], summary: "List pending team invitations", params: projectTeamParams, response: data },
  }, async (request) => ok(await teamInvitations.list(actorOf(request), request.params.projectId, request.params.teamId)));

  server.post(projectTeamInvitations, {
    preHandler, config: { rateLimit: {} },
    schema: { tags: ["Team"], summary: "Invite a project member to a team", params: projectTeamParams,
      body: z.object({ member_id: id }).strict(), response: created },
  }, async (request, reply) => {
    const { projectId, teamId } = request.params;
    return reply.code(201).send(ok(await teamInvitations.create(actorOf(request), projectId, teamId, request.body.member_id)));
  });

  server.delete(`${projectTeamInvitations}/:invitationId`, {
    preHandler,
    schema: { tags: ["Team"], summary: "Cancel a team invitation", params: projectTeamParams.extend({ invitationId: id }), response: empty },
  }, async (request) => {
    const { projectId, teamId, invitationId } = request.params;
    await teamInvitations.revoke(actorOf(request), projectId, teamId, invitationId);
    return ok(null);
  });

  server.post("/api/v1/team-invitations/:invitationId/accept", {
    preHandler, config: { rateLimit: {} },
    schema: { tags: ["Team"], summary: "Accept a team invitation", params: z.object({ invitationId: id }), response: data },
  }, async (request) => ok(await teamInvitations.accept(actorOf(request), request.params.invitationId)));

  server.delete("/api/v1/projects/:projectId/teams/:teamId", {
    preHandler,
    schema: { tags: ["Team"], summary: "Detach a project team", params: projectParams.extend({ teamId: id }), response: data },
  }, async (request) => ok(await domainController.removeProjectTeam(actorOf(request), request.params.projectId, request.params.teamId)));

  server.post("/api/v1/projects/:projectId/tasks", {
    preHandler,
    schema: {
      tags: ["Task"], summary: "Create a team-owned task", params: projectParams, body: taskBody.strict(), response: created,
    },
  }, async (request, reply) => {
    const { title, column_id, team_id, description, priority, labels, assignee_id, start_date, due_date } = request.body;
    const task = await domainController.createTask(actorOf(request), request.params.projectId, {
      title, column_id, team_id,
      ...(description !== undefined ? { description } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(labels !== undefined ? { labels } : {}),
      ...(assignee_id !== undefined ? { assignee_id } : {}),
      ...(start_date ? { start_date: new Date(start_date) } : {}),
      ...(due_date ? { due_date: new Date(due_date) } : {}),
    });
    return reply.code(201).send(ok(task));
  });

  server.get("/api/v1/projects/:projectId/tasks", {
    preHandler, schema: { tags: ["Task"], summary: "List project tasks", params: projectParams, response: list },
  }, async (request) => ok(await domainController.listTasks(actorOf(request), request.params.projectId)));

  server.get("/api/v1/tasks/:taskId", {
    preHandler, schema: { tags: ["Task"], summary: "Get task detail", params: taskParams, response: data },
  }, async (request) => ok(await domainController.getTask(actorOf(request), request.params.taskId)));

  server.patch("/api/v1/tasks/:taskId", {
    preHandler,
    schema: {
      tags: ["Task"], summary: "Update a task", params: taskParams,
      body: taskBody.omit({ column_id: true }).partial().extend({
        expected_version,
        assignee_id: id.nullable().optional(),
        start_date: date.nullable().optional(),
        due_date: date.nullable().optional(),
      }).strict(),
      response: data,
    },
  }, async (request) => {
    const { title, description, priority, team_id, assignee_id, labels, ...schedule } = request.body;
    return ok(await domainController.updateTask(actorOf(request), request.params.taskId, {
      ...dates(schedule),
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(team_id !== undefined ? { team_id } : {}),
      ...(labels !== undefined ? { labels } : {}),
      ...(assignee_id !== undefined ? { assignee_id } : {}),
    }));
  });

  server.patch("/api/v1/tasks/:taskId/move", {
    preHandler,
    schema: {
      tags: ["Task"], summary: "Move or reorder a task", params: taskParams,
      body: z.object({ column_id: id, position, expected_version }).strict(), response: data,
    },
  }, async (request) => ok(await domainController.moveTask(actorOf(request), request.params.taskId, request.body)));

  server.delete("/api/v1/tasks/:taskId", {
    preHandler, schema: { tags: ["Task"], summary: "Archive a task", params: taskParams, response: empty },
  }, async (request) => {
    await domainController.deleteTask(actorOf(request), request.params.taskId);
    return ok(null);
  });
};
