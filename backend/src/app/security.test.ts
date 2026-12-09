import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import identityController from "../controllers/identity.controller.ts";
import workspaceController from "../controllers/workspace.controller.ts";
import { AppError } from "../shared/errors/index.ts";
import { buildApp } from "./build_app.ts";

let app: FastifyInstance;

beforeAll(async () => {
  vi.stubEnv("RATE_LIMIT_MAX", "2");
  app = await buildApp({ registerDocs: false });
  vi.unstubAllEnvs();
});
afterAll(async () => { await app.close(); });

describe("public route policy", () => {
  it.each([
    ["GET", "/api/v1/invitations/:id", 404],
    ["POST", "/api/v1/invitations/:id/activate", 422],
    ["POST", "/api/v1/invitations/:id/accept", 401],
    ["GET", "/api/v1/workspaces/:id/invitations", 401],
    ["POST", "/api/v1/workspaces/:id/invitations", 422],
    ["POST", "/api/v1/workspaces/workspace/invitations/:id/resend", 401],
    ["POST", "/api/v1/workspaces/workspace/invitations/:id/revoke", 401],
  ] as const)("rate-limits %s %s across resource IDs", async (method, path, initialStatus) => {
    vi.spyOn(workspaceController, "validateInvitation").mockRejectedValue(new AppError(404, "not_found", "Invitation not found"));
    const request = (id: string) => app.inject({ method, url: path.replace(":id", id) });
    expect((await request("first")).statusCode).toBe(initialStatus);
    expect((await request("second")).statusCode).toBe(initialStatus);
    const response = await request("third");
    expect(response.statusCode).toBe(429);
    expect(response.headers["retry-after"]).toBeDefined();
    expect(response.json()).toMatchObject({ data: null, error_details: "rate_limited" });
  });

  it("only registers scoped resource routes", () => {
    expect(app.hasRoute({ method: "GET", url: "/api/v1/member-auth-token" })).toBe(false);
    expect(app.hasRoute({ method: "GET", url: "/api/v1/workspaces" })).toBe(true);
  });

  it("delivers the refresh credential only through an HttpOnly cookie", async () => {
    vi.spyOn(identityController, "login").mockResolvedValue({
      member: {
        id: "id", member_id: "member", workspace_id: "workspace", workspace_name: "Workspace",
        role_id: "role", role_code: "EMPLOYEE", role_name: "Employee", app_name: "vynzo",
        name: "Member", email: "member@example.test", is_active: true, createdAt: "",
      } as Awaited<ReturnType<typeof identityController.login>>["member"],
      accessToken: "test-access",
      refreshToken: "test-refresh",
      refreshExpiresAt: new Date(),
      maxAge: 100,
    });
    const response = await app.inject({
      method: "POST", url: "/api/v1/auth/login",
      payload: { email: "member@example.test", password: "test-password" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data).toMatchObject({ access_token: "test-access" });
    expect(response.body).not.toContain("test-refresh");
    expect(response.headers["set-cookie"]).toContain("HttpOnly");
  });
});
