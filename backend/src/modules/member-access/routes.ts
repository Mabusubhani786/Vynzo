import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { makeAuthenticate } from "../../shared/auth/authenticate.ts";
import { AppError } from "../../shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "../../shared/utils/response.ts";
import type { MemberAccessRepository } from "./repository.ts";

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

const memberIdOf = (request: { authUser?: { user_id?: string } }): string => {
  if (!request.authUser?.user_id) throw new AppError(401, "unauthorized", "Unauthorized");
  return request.authUser.user_id;
};

export const registerMemberAccessRoutes = (
  server: FastifyInstance,
  repository: MemberAccessRepository,
  findUserById: Parameters<typeof makeAuthenticate>[0],
): void => {
  const authenticate = { preHandler: makeAuthenticate(findUserById) };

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
    async (request) => ok(await repository.listWorkspaces(memberIdOf(request))),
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
        await repository.listProjects(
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
        await repository.listTasks(
          memberIdOf(request),
          (request.params as { projectId: string }).projectId,
        ),
      ),
  );
};
