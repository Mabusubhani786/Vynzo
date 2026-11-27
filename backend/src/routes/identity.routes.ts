import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getEnv } from "@/config/env.ts";
import { makeAuthenticate } from "@/shared/auth/authenticate.ts";
import { AppError } from "@/shared/errors/index.ts";
import {
  created,
  errorResponses,
  message,
  ok,
  successSchema,
} from "@/shared/utils/response.ts";
import identityController from "@/controllers/identity.controller.ts";
import { findUserById } from "@/schemas/collections/user.schema.ts";

const userSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  workspace_id: z.string(),
  role_code: z.string(),
  role_id: z.string(),
  role_name: z.string(),
  app_name: z.string(),
  name: z.string(),
  email: z.string(),
  first_name: z.string().optional(),
  middle_name: z.string().optional(),
  last_name: z.string().optional(),
  user_name: z.string().optional(),
  avatar: z.string().optional(),
  is_active: z.boolean(),
  created_date: z.string().optional(),
  updated_date: z.string().optional(),
  created_by: z.string().optional(),
  updated_by: z.string().optional(),
  createdAt: z.string(),
});

const registerBody = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
});

const loginBody = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

const profileBody = z.object({
  name: z.string().trim().min(1).max(100),
});

const changePasswordBody = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8).max(128),
});

const authResponse = successSchema(
  z.object({ user: userSchema, access_token: z.string(), refresh_token: z.string() }),
);
const userResponse = successSchema(userSchema);
const messageResponse = successSchema(z.null());

const cookieAttributes = (maxAge: number): string => {
  const env = getEnv();
  const secure =
    env.NODE_ENV === "production" || env.COOKIE_SECURE === "true" ? "; Secure" : "";
  return `Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
};

const setRefreshCookie = (
  reply: { header: (key: string, value: string) => unknown },
  token: string,
  maxAge: number,
): void => {
  reply.header("Set-Cookie", `vynzo_refresh=${token}; ${cookieAttributes(maxAge)}`);
};

export const registerIdentityRoutes = (server: FastifyInstance): void => {
  const authRateLimit = {
    rateLimit: { max: getEnv().RATE_LIMIT_MAX, timeWindow: "1 minute" },
  };
  const authenticate = { preHandler: makeAuthenticate(findUserById) };

  server.post(
    "/api/v1/auth/register",
    {
      schema: {
        tags: ["Identity"],
        summary: "Register an account and start a session",
        body: registerBody,
        response: {
          201: authResponse,
          ...errorResponses(401, 409, 422, 429, 500),
        },
      },
      config: authRateLimit,
    },
    async (request, reply) => {
      const result = await identityController.register(request.body as z.infer<typeof registerBody>);
      setRefreshCookie(reply, result.refreshToken, result.maxAge);
      return reply
        .code(201)
        .send(
          created(
            { user: result.user, access_token: result.accessToken, refresh_token: result.refreshToken },
            { message: "Account created" },
          ),
        );
    },
  );

  server.post(
    "/api/v1/auth/login",
    {
      schema: {
        tags: ["Identity"],
        summary: "Sign in with email and password",
        body: loginBody,
        response: { 200: authResponse, ...errorResponses(401, 422, 429, 500) },
      },
      config: authRateLimit,
    },
    async (request, reply) => {
      const result = await identityController.login(request.body as z.infer<typeof loginBody>);
      setRefreshCookie(reply, result.refreshToken, result.maxAge);
      return reply.send(ok({ user: result.user, access_token: result.accessToken, refresh_token: result.refreshToken }));
    },
  );

  server.post(
    "/api/v1/auth/refresh",
    {
      schema: {
        tags: ["Identity"],
        summary: "Rotate the refresh session and issue a new access token",
        response: { 200: authResponse, ...errorResponses(401, 429, 500) },
      },
      config: authRateLimit,
    },
    async (request, reply) => {
      const token = request.cookies?.vynzo_refresh ?? "";
      if (!token) throw new AppError(401, "unauthorized", "Unauthorized");
      const result = await identityController.refresh(token);
      setRefreshCookie(reply, result.refreshToken, result.maxAge);
      return reply.send(ok({ user: result.user, access_token: result.accessToken, refresh_token: result.refreshToken }));
    },
  );

  server.post(
    "/api/v1/auth/logout",
    {
      schema: {
        tags: ["Identity"],
        summary: "Revoke the current refresh session",
        response: { 200: messageResponse, ...errorResponses(429, 500) },
      },
      config: authRateLimit,
    },
    async (request, reply) => {
      await identityController.logout(request.cookies?.vynzo_refresh ?? "");
      setRefreshCookie(reply, "", 0);
      return reply.send(message("Signed out successfully"));
    },
  );

  server.get(
    "/api/v1/auth/me",
    {
      ...authenticate,
      schema: {
        tags: ["Identity"],
        summary: "Get the current user",
        security: [{ bearerAuth: [] }],
        response: { 200: userResponse, ...errorResponses(401, 500) },
      },
    },
    async (request) => ok(identityController.toPublicUser(request.authUser!)),
  );

  server.patch(
    "/api/v1/auth/me",
    {
      ...authenticate,
      schema: {
        tags: ["Identity"],
        summary: "Update the current user's profile",
        security: [{ bearerAuth: [] }],
        body: profileBody,
        response: { 200: userResponse, ...errorResponses(401, 422, 500) },
      },
    },
    async (request) =>
      ok(
        await identityController.updateProfile(
          request.authUser!.id,
          request.body as z.infer<typeof profileBody>,
        ),
        { message: "Profile updated" },
      ),
  );

  server.post(
    "/api/v1/auth/change-password",
    {
      ...authenticate,
      schema: {
        tags: ["Identity"],
        summary: "Change the current user's password",
        security: [{ bearerAuth: [] }],
        body: changePasswordBody,
        response: { 200: messageResponse, ...errorResponses(401, 422, 500) },
      },
    },
    async (request) => {
      await identityController.changePassword(
        request.authUser!.id,
        request.body as z.infer<typeof changePasswordBody>,
      );
      return message("Password changed");
    },
  );
};
