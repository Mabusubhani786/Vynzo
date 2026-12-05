import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import identityController from "../controllers/identity.controller.ts";
import { logger } from "../shared/utils/logger.ts";
import { buildApp } from "./build_app.ts";

let app: FastifyInstance;

beforeAll(async () => { app = await buildApp({ registerDocs: false }); });
afterAll(async () => { await app.close(); });

describe("public route policy", () => {
  it("returns a server-generated request ID that matches the validation diagnostic", async () => {
    const diagnostic = vi.spyOn(logger, "warn");
    const response = await app.inject({
      method: "POST", url: "/api/v1/auth/login",
      headers: { "request-id": "client-supplied" }, payload: {},
    });
    const requestId = response.headers["x-request-id"];
    expect(response.statusCode).toBe(422);
    expect(requestId).toMatch(/^[a-f0-9-]{36}$/);
    expect(diagnostic).toHaveBeenCalledWith(
      expect.objectContaining({ reqId: requestId, statusCode: 422 }),
      "Request rejected",
    );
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
