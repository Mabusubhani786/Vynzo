import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { makeAuthenticate } from "../../shared/auth/authenticate.ts";
import { AppError } from "../../shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "../../shared/utils/response.ts";
import * as service from "./service.ts";
import type { WorkspaceRepository } from "./types.ts";

const workspaceSchema = z.object({
  workspace_id: z.string(),
  app_name: z.string(),
  name: z.string(),
  owner_user_id: z.string(),
  status: z.enum(["active", "archived"]),
  description: z.string().optional(),
  workspace_members_ids: z.array(z.object({
    user_id: z.string(),
    role_code: z.string(),
    status: z.string(),
    joined_date: z.string(),
  })).optional(),
  project_ids: z.array(z.string()).optional(),
});

const memberSchema = z.object({
  workspace_id: z.string(),
  user_id: z.string(),
  role_code: z.string(),
  status: z.enum(["active", "removed"]),
});

const workspaceBody = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
});

const invitationBody = z.object({
  email: z.string().trim().email(),
  role_code: z.enum(["ADMIN", "MEMBER", "VIEWER"]),
});

const tokenParam = z.object({ token: z.string().min(1) });
const workspaceParams = z.object({ workspaceId: z.string().min(1) });
const invitationParams = z.object({
  workspaceId: z.string().min(1),
  invitationId: z.string().min(1),
});

const singleWorkspace = successSchema(workspaceSchema);
const listWorkspaces = successSchema(z.array(workspaceSchema));
const listMembersResponse = successSchema(z.array(memberSchema));

const actorOf = (request: {
  authUser?: { user_id: string; email: string };
}) => {
  if (!request.authUser) throw new AppError(401, "unauthorized", "Unauthorized");
  return { user_id: request.authUser.user_id, email: request.authUser.email };
};

export const registerWorkspaceRoutes = (
  server: FastifyInstance,
  repo: WorkspaceRepository,
  findUserById: (id: string) => Promise<{ user_id: string; email: string } | null>,
): void => {
  const authenticate = { preHandler: makeAuthenticate(findUserById as never) };

  server.post(
    "/api/v1/workspaces",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "Create a workspace",
        body: workspaceBody,
        response: { 201: singleWorkspace, ...errorResponses(401, 422, 500) },
      },
    },
    async (request, reply) =>
      reply
        .code(201)
        .send(
          ok(
            await service.createWorkspace(repo, actorOf(request), (() => {
              const body = request.body as z.infer<typeof workspaceBody>;
              return {
                name: body.name,
                ...(body.description !== undefined ? { description: body.description } : {}),
              };
            })()),
          ),
        ),
  );

  server.get(
    "/api/v1/workspaces",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "List accessible workspaces",
        response: { 200: listWorkspaces, ...errorResponses(401, 500) },
      },
    },
    async (request) => ok(await service.listWorkspaces(repo, actorOf(request))),
  );

  server.get(
    "/api/v1/workspaces/:workspaceId",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "Get a workspace",
        params: workspaceParams,
        response: { 200: singleWorkspace, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.getWorkspace(
          repo,
          actorOf(request),
          (request.params as z.infer<typeof workspaceParams>).workspaceId,
        ),
      ),
  );

  server.patch(
    "/api/v1/workspaces/:workspaceId",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "Update a workspace",
        params: workspaceParams,
        body: workspaceBody.partial(),
        response: { 200: singleWorkspace, ...errorResponses(401, 403, 404, 422, 500) },
      },
    },
    async (request) =>
      ok(
        await service.updateWorkspace(
          repo,
          actorOf(request),
          (request.params as z.infer<typeof workspaceParams>).workspaceId,
          (() => {
            const body = request.body as z.infer<typeof workspaceBody>;
            return {
              ...(body.name !== undefined ? { name: body.name } : {}),
              ...(body.description !== undefined ? { description: body.description } : {}),
            };
          })(),
        ),
      ),
  );

  server.get(
    "/api/v1/workspaces/:workspaceId/members",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "List workspace members",
        params: workspaceParams,
        response: { 200: listMembersResponse, ...errorResponses(401, 404, 500) },
      },
    },
    async (request) =>
      ok(
        await service.listMembers(
          repo,
          actorOf(request),
          (request.params as z.infer<typeof workspaceParams>).workspaceId,
        ),
      ),
  );

  server.post(
    "/api/v1/workspaces/:workspaceId/invitations",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "Invite a member",
        params: workspaceParams,
        body: invitationBody,
        response: {
          201: successSchema(
            z.object({
              invitation: z.object({
                invitation_id: z.string(),
                workspace_id: z.string(),
                email: z.string(),
                role_code: z.string(),
                expires_at: z.string(),
              }),
              token: z.string(),
            }),
          ),
          ...errorResponses(401, 403, 409, 422, 500),
        },
      },
    },
    async (request, reply) => {
      const { invitation, token } = await service.createInvitation(
        repo,
        actorOf(request),
        (request.params as z.infer<typeof workspaceParams>).workspaceId,
        request.body as z.infer<typeof invitationBody>,
      );
      return reply.code(201).send(
        ok({
          invitation: {
            invitation_id: invitation.invitation_id,
            workspace_id: invitation.workspace_id,
            email: invitation.email,
            role_code: invitation.role_code,
            expires_at: invitation.expires_at.toISOString(),
          },
          token,
        }),
      );
    },
  );

  server.get(
    "/api/v1/invitations/:token",
    {
      schema: {
        tags: ["Workspace"],
        summary: "Validate an invitation",
        params: tokenParam,
        response: {
          200: successSchema(
            z.object({ email: z.string(), role_code: z.string(), workspace_name: z.string() }),
          ),
          ...errorResponses(404, 410, 500),
        },
      },
    },
    async (request) =>
      ok(await service.validateInvitation(repo, (request.params as z.infer<typeof tokenParam>).token)),
  );

  server.post(
    "/api/v1/invitations/:token/accept",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "Accept an invitation",
        params: tokenParam,
        response: { 200: singleWorkspace, ...errorResponses(401, 403, 404, 410, 500) },
      },
    },
    async (request) =>
      ok(
        await service.acceptInvitation(
          repo,
          actorOf(request),
          (request.params as z.infer<typeof tokenParam>).token,
        ),
      ),
  );

  server.post(
    "/api/v1/workspaces/:workspaceId/invitations/:invitationId/revoke",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "Revoke an invitation",
        params: invitationParams,
        response: { 200: successSchema(z.null()), ...errorResponses(401, 403, 404, 500) },
      },
    },
    async (request) => {
      const params = request.params as z.infer<typeof invitationParams>;
      await service.revokeInvitation(repo, actorOf(request), params.workspaceId, params.invitationId);
      return ok(null);
    },
  );
};
