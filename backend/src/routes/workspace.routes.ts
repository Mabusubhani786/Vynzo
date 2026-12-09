import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { setRefreshCookie } from "./auth.routes.ts";
import workspaceController, { WORKSPACE_INVITATION_ROLE_CODES } from "@/controllers/workspace.controller.ts";
import identityController from "@/controllers/identity.controller.ts";
import { makeAuthenticate } from "@/shared/auth/authenticate.ts";
import { AppError } from "@/shared/errors/index.ts";
import { errorResponses, ok, successSchema } from "@/shared/utils/response.ts";

const workspaceSchema = z.object({
  workspace_id: z.string(),
  app_name: z.string(),
  name: z.string(),
  owner_member_id: z.string(),
  status: z.enum(["active", "archived"]),
  description: z.string().optional(),
  total_projects: z.number(),
  total_members: z.number(),
  created_by: z.string(),
  updated_by: z.string(),
});

const memberSchema = z.object({
  workspace_id: z.string(),
  member_id: z.string(),
  role_code: z.string(),
  status: z.enum(["active", "removed"]),
  name: z.string(),
});

const workspaceBody = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
});

const invitationRoleCode = z.enum(WORKSPACE_INVITATION_ROLE_CODES);
const invitationBody = z.object({
  email: z.string().trim().email(),
  first_name: z.string().trim().min(1).max(100).optional(),
  last_name: z.string().trim().min(1).max(100).optional(),
  role_code: invitationRoleCode,
});

const activationBody = z.object({
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  temporary_password: z.string().min(1),
  new_password: z.string().min(8).max(128),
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

const invitationViewSchema = z.object({
  invitation_id: z.string(),
  workspace_id: z.string(),
  email: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  role_code: z.string(),
  status: z.enum(["pending", "accepted", "expired", "revoked"]),
  invited_by_name: z.string(),
  created_date: z.string().optional(),
  expires_at: z.string(),
});

const actorOf = (request: {
  authMember?: { member_id: string; email: string; name?: string; role_code?: string };
}) => {
  if (!request.authMember) throw new AppError(401, "unauthorized", "Unauthorized");
  return {
    member_id: request.authMember.member_id,
    email: request.authMember.email,
    ...(request.authMember.name ? { name: request.authMember.name } : {}),
    ...(request.authMember.role_code ? { role_code: request.authMember.role_code } : {}),
  };
};

export const registerWorkspaceRoutes = (server: FastifyInstance): void => {
  const authenticate = { preHandler: makeAuthenticate(identityController.findMemberById) };

  const memberParams = workspaceParams.extend({ memberId: z.string().min(1) });
  const memberRole = z.object({ role_code: invitationRoleCode });
  server.patch("/api/v1/workspaces/:workspaceId/members/:memberId", {
    ...authenticate,
    schema: { tags: ["Workspace"], params: memberParams, body: memberRole, response: { 200: successSchema(z.null()), ...errorResponses(401, 403, 404, 422, 500) } },
  }, async (request) => {
    const { workspaceId, memberId } = memberParams.parse(request.params);
    await workspaceController.changeMember(actorOf(request), workspaceId, memberId, memberRole.parse(request.body).role_code);
    return ok(null);
  });
  server.delete("/api/v1/workspaces/:workspaceId/members/:memberId", {
    ...authenticate,
    schema: { tags: ["Workspace"], params: memberParams, response: { 200: successSchema(z.null()), ...errorResponses(401, 403, 404, 422, 500) } },
  }, async (request) => {
    const { workspaceId, memberId } = memberParams.parse(request.params);
    await workspaceController.changeMember(actorOf(request), workspaceId, memberId);
    return ok(null);
  });

  server.post(
    "/api/v1/workspaces",
    {
      ...authenticate,
      schema: {
        tags: ["Workspace"],
        summary: "Create a workspace",
        body: workspaceBody,
        response: { 201: singleWorkspace, ...errorResponses(401, 403, 422, 500) },
      },
    },
    async (request, reply) =>
      reply
        .code(201)
        .send(
          ok(
            await workspaceController.createWorkspace(actorOf(request), (() => {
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
    async (request) => ok(await workspaceController.listWorkspaces(actorOf(request))),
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
        await workspaceController.getWorkspace(
          actorOf(request),
          (request.params as z.infer<typeof workspaceParams>).workspaceId,
        ),
      ),
  );

  const imageResponse = { 200: successSchema(z.object({ image: z.string().nullable() })), ...errorResponses(401, 403, 404, 422, 500) };
  const imageBody = z.strictObject({ image: z.string().max(4 * Math.ceil(256 * 1024 / 3) + 32).nullable() });
  server.get("/api/v1/workspaces/:workspaceId/image", {
    ...authenticate, schema: { tags: ["Workspace"], summary: "Get the workspace image", params: workspaceParams, response: imageResponse },
  }, async (request, reply) => {
    reply.header("Cache-Control", "private, no-store");
    return ok(await workspaceController.getImage(actorOf(request), workspaceParams.parse(request.params).workspaceId));
  });
  server.put("/api/v1/workspaces/:workspaceId/image", {
    ...authenticate, bodyLimit: 360_000,
    schema: { tags: ["Workspace"], summary: "Replace or remove the workspace image", params: workspaceParams, body: imageBody, response: imageResponse },
  }, async (request, reply) => {
    reply.header("Cache-Control", "private, no-store");
    return ok(await workspaceController.updateImage(actorOf(request), workspaceParams.parse(request.params).workspaceId, imageBody.parse(request.body).image));
  });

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
        await workspaceController.updateWorkspace(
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
        await workspaceController.listMembers(
          actorOf(request),
          (request.params as z.infer<typeof workspaceParams>).workspaceId,
        ),
      ),
  );

  server.get("/api/v1/workspaces/:workspaceId/invitation-roles", {
    ...authenticate,
    schema: {
      tags: ["Workspace"],
      summary: "List roles available for workspace invitations",
      params: workspaceParams,
      response: {
        200: successSchema(z.array(z.object({ code: invitationRoleCode, name: z.string() }))),
        ...errorResponses(401, 403, 404, 500),
      },
    },
  }, async (request) => {
    const { workspaceId } = workspaceParams.parse(request.params);
    return ok(await workspaceController.listInvitationRoles(actorOf(request), workspaceId));
  });

  server.post(
    "/api/v1/workspaces/:workspaceId/invitations",
    {
      ...authenticate,
      config: { rateLimit: {} },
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
              link: z.string(),
              temporary_password: z.string().optional(),
              token: z.string(),
            }),
          ),
          ...errorResponses(401, 403, 409, 422, 429, 500),
        },
      },
    },
    async (request, reply) => {
      const { invitation, link, token, temporary_password } = await workspaceController.createInvitation(
        actorOf(request),
        (request.params as z.infer<typeof workspaceParams>).workspaceId,
        request.body as z.infer<typeof invitationBody>,
      );
      return reply.header("Cache-Control", "no-store").code(201).send(
        ok({
          invitation: {
            invitation_id: invitation.invitation_id,
            workspace_id: invitation.workspace_id,
            email: invitation.email,
            role_code: invitation.role_code,
            expires_at: invitation.expires_at.toISOString(),
          },
          link,
          token,
          temporary_password,
        }),
      );
    },
  );

  server.get(
    "/api/v1/workspaces/:workspaceId/invitations",
    {
      ...authenticate,
      config: { rateLimit: {} },
      schema: {
        tags: ["Workspace"],
        summary: "List workspace invitations",
        params: workspaceParams,
        response: { 200: successSchema(z.array(invitationViewSchema)), ...errorResponses(401, 403, 429, 500) },
      },
    },
    async (request) => {
      const items = await workspaceController.listInvitations(
        actorOf(request),
        (request.params as z.infer<typeof workspaceParams>).workspaceId,
      );
      return ok(
        items.map((item) => ({
          ...item,
          expires_at: item.expires_at.toISOString(),
          ...(item.created_date ? { created_date: item.created_date.toISOString() } : {}),
        })),
      );
    },
  );

  server.post(
    "/api/v1/invitations/:token/activate",
    {
      config: { rateLimit: {} },
      schema: {
        tags: ["Workspace"],
        summary: "Activate a new account from an invitation",
        params: tokenParam,
        body: activationBody,
        response: {
          200: successSchema(z.object({ workspace: workspaceSchema, auth: z.unknown() })),
          ...errorResponses(401, 409, 422, 429, 500),
        },
      },
    },
    async (request, reply) => {
      const { workspace, auth } = await workspaceController.activateInvitation(
        (request.params as z.infer<typeof tokenParam>).token,
        request.body as z.infer<typeof activationBody>,
      );
      setRefreshCookie(reply, auth.refreshToken, auth.maxAge);
      return ok({ workspace, auth: { member: auth.member, access_token: auth.accessToken } });
    },
  );

  server.post(
    "/api/v1/workspaces/:workspaceId/invitations/:invitationId/resend",
    {
      ...authenticate,
      config: { rateLimit: {} },
      schema: {
        tags: ["Workspace"],
        summary: "Resend an invitation",
        params: invitationParams,
        response: {
          200: successSchema(
            z.object({
              invitation: z.object({
                invitation_id: z.string(),
                workspace_id: z.string(),
                email: z.string(),
                role_code: z.string(),
                expires_at: z.string(),
              }),
              link: z.string(),
              token: z.string(),
              temporary_password: z.string().optional(),
            }),
          ),
          ...errorResponses(401, 403, 404, 409, 429, 500),
        },
      },
    },
    async (request, reply) => {
      const params = request.params as z.infer<typeof invitationParams>;
      const { invitation, link, token, temporary_password } = await workspaceController.resendInvitation(
        actorOf(request),
        params.workspaceId,
        params.invitationId,
      );
      reply.header("Cache-Control", "no-store");
      return ok({
        invitation: {
          invitation_id: invitation.invitation_id,
          workspace_id: invitation.workspace_id,
          email: invitation.email,
          role_code: invitation.role_code,
          expires_at: invitation.expires_at.toISOString(),
        },
        link,
        token,
        temporary_password,
      });
    },
  );

  server.get(
    "/api/v1/invitations/:token",
    {
      config: { rateLimit: {} },
      schema: {
        tags: ["Workspace"],
        summary: "Validate an invitation",
        params: tokenParam,
        response: {
          200: successSchema(
            z.object({
              email: z.string(),
              first_name: z.string(),
              last_name: z.string(),
              role_code: z.string(),
              workspace_name: z.string(),
              inviter_name: z.string(),
              expires_at: z.string(),
              status: z.enum(["pending", "accepted", "expired", "revoked"]),
            }),
          ),
          ...errorResponses(404, 410, 429, 500),
        },
      },
    },
    async (request) =>
      ok(await workspaceController.validateInvitation((request.params as z.infer<typeof tokenParam>).token)),
  );

  server.post(
    "/api/v1/invitations/:token/accept",
    {
      ...authenticate,
      config: { rateLimit: {} },
      schema: {
        tags: ["Workspace"],
        summary: "Accept an invitation",
        params: tokenParam,
        response: { 200: singleWorkspace, ...errorResponses(401, 403, 404, 410, 429, 500) },
      },
    },
    async (request) =>
      ok(
        await workspaceController.acceptInvitation(
          actorOf(request),
          (request.params as z.infer<typeof tokenParam>).token,
        ),
      ),
  );

  server.post(
    "/api/v1/workspaces/:workspaceId/invitations/:invitationId/revoke",
    {
      ...authenticate,
      config: { rateLimit: {} },
      schema: {
        tags: ["Workspace"],
        summary: "Revoke an invitation",
        params: invitationParams,
        response: { 200: successSchema(z.null()), ...errorResponses(401, 403, 404, 429, 500) },
      },
    },
    async (request) => {
      const params = request.params as z.infer<typeof invitationParams>;
      await workspaceController.revokeInvitation(
        actorOf(request),
        params.workspaceId,
        params.invitationId,
      );
      return ok(null);
    },
  );
};
