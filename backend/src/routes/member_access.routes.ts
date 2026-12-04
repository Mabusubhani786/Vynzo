import type { FastifyInstance } from "fastify";
import { z } from "zod";
import memberAccessController from "@/controllers/member_access.controller.ts";
import identityController from "@/controllers/identity.controller.ts";
import { makeAuthenticate } from "@/shared/auth/authenticate.ts";
import { AppError } from "@/shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "@/shared/utils/response.ts";

const workspaceMemberSchema = z.object({
  workspace_id: z.string(),
  workspace_name: z.string(),
  member_id: z.string(),
  member_name: z.string(),
  role_code: z.string(),
});

const projectMembershipSchema = z.object({
  app_name: z.string(),
  workspace_id: z.string(),
  workspace_name: z.string(),
  project_id: z.string(),
  project_name: z.string(),
  member_id: z.string(),
  member_name: z.string(),
  role_code: z.string(),
  status: z.enum(["active", "removed"]),
});

const taskMemberSchema = z.object({
  workspace_id: z.string(),
  project_id: z.string(),
  member_id: z.string(),
  member_name: z.string(),
  task_id: z.string(),
  task_title: z.string(),
  relation: z.enum(["assignee", "reporter"]),
});

const memberIdOf = (request: { authMember?: { member_id?: string } }): string => {
  if (!request.authMember?.member_id) throw new AppError(401, "unauthorized", "Unauthorized");
  return request.authMember.member_id;
};

export const registerMemberAccessRoutes = (server: FastifyInstance): void => {
  const authenticate = { preHandler: makeAuthenticate(identityController.findMemberById) };

  server.get(
    "/api/v1/members/me/workspaces",
    {
      ...authenticate,
      schema: {
        tags: ["Member access"],
        summary: "List workspaces for the signed-in member",
        response: { 200: successSchema(z.array(workspaceMemberSchema)), ...errorResponses(401, 500) },
      },
    },
    async (request) => ok(await memberAccessController.listWorkspaces(memberIdOf(request))),
  );

  server.get(
    "/api/v1/members/me/workspaces/:workspaceId/projects",
    {
      ...authenticate,
      schema: {
        tags: ["Member access"],
        summary: "List projects for the signed-in member in a workspace",
        params: z.object({ workspaceId: z.string() }),
        response: { 200: successSchema(z.array(projectMembershipSchema)), ...errorResponses(401, 500) },
      },
    },
    async (request) =>
      ok(
        await memberAccessController.listProjects(
          memberIdOf(request),
          (request.params as { workspaceId: string }).workspaceId,
        ),
      ),
  );

  server.get(
    "/api/v1/members/me/projects/:projectId/tasks",
    {
      ...authenticate,
      schema: {
        tags: ["Member access"],
        summary: "List tasks for the signed-in member in a project",
        params: z.object({ projectId: z.string() }),
        response: { 200: successSchema(z.array(taskMemberSchema)), ...errorResponses(401, 500) },
      },
    },
    async (request) =>
      ok(
        await memberAccessController.listTasks(
          memberIdOf(request),
          (request.params as { projectId: string }).projectId,
        ),
      ),
  );
};
