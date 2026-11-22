import { beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app/build-app.ts";
import { createMemoryRepository } from "./memory.repository.ts";

process.env.JWT_SECRET = "test-secret-that-is-long-enough-1234567890";
process.env.BCRYPT_SALT_ROUNDS = "4";
process.env.NODE_ENV = "test";
process.env.RATE_LIMIT_MAX = "1000";

const setCookieOf = (headers: Record<string, unknown>): string => {
  const raw = headers["set-cookie"];
  return Array.isArray(raw) ? String(raw[0] ?? "") : String(raw ?? "");
};

const refreshTokenOf = (headers: Record<string, unknown>): string =>
  setCookieOf(headers).match(/vynzo_refresh=([^;]+)/)?.[1] ?? "";

const registerPayload = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  password: "correct-horse",
};

describe("identity foundation", () => {
  let app: FastifyInstance;
  let fixture: ReturnType<typeof createMemoryRepository>;

  beforeEach(async () => {
    fixture = createMemoryRepository();
    app = await buildApp({ repository: fixture.repository, checkDb: () => true });
  });

  it("rejects invalid registration input with 422 and no PII in the body", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { name: "", email: "not-an-email", password: "short" },
    });

    expect(response.statusCode).toBe(422);
    const body = response.json();
    expect(body.error.code).toBe("validation_error");
    expect(Array.isArray(body.error.details)).toBe(true);
    expect(JSON.stringify(body)).not.toContain("not-an-email");
  });

  it("registers, hides the password hash, and sets an HttpOnly SameSite cookie", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: registerPayload,
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.message).toBe("Account created");
    expect(body.data.user.email).toBe("ada@example.com");
    expect(JSON.stringify(body)).not.toContain("passwordHash");
    expect(JSON.stringify(body)).not.toContain("correct-horse");
    expect(typeof body.data.accessToken).toBe("string");
    const cookie = setCookieOf(response.headers as Record<string, unknown>);
    expect(cookie).toMatch(/vynzo_refresh=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(fixture.users).toHaveLength(1);
    expect(fixture.users[0]?.passwordHash).not.toBe("correct-horse");
  });

  it("returns a generic 409 for duplicate registration", async () => {
    await app.inject({ method: "POST", url: "/api/v1/auth/register", payload: registerPayload });
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: registerPayload,
    });

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("conflict");
  });

  it("signs in valid credentials and rejects invalid ones generically", async () => {
    await app.inject({ method: "POST", url: "/api/v1/auth/register", payload: registerPayload });

    const ok = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "ada@example.com", password: "correct-horse" },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.accessToken).toBeTruthy();

    for (const payload of [
      { email: "ada@example.com", password: "wrong-password" },
      { email: "nobody@example.com", password: "correct-horse" },
    ]) {
      const bad = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload });
      expect(bad.statusCode).toBe(401);
      expect(bad.json().error.message).toBe("Invalid credentials");
    }
  });

  it("requires a valid access token for me and profiles", async () => {
    const registered = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: registerPayload,
    });
    const token = registered.json().data.accessToken as string;

    expect((await app.inject({ method: "GET", url: "/api/v1/auth/me" })).statusCode).toBe(401);
    const invalid = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: "Bearer not-a-token" },
    });
    expect(invalid.statusCode).toBe(401);
    expect(invalid.json().error.message).toBe("Unauthorized");

    const authorized = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(authorized.statusCode).toBe(200);
    expect(authorized.json().data.email).toBe("ada@example.com");
    expect(JSON.stringify(authorized.json())).not.toContain("passwordHash");
  });

  it("validates and applies profile updates", async () => {
    const registered = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: registerPayload,
    });
    const token = registered.json().data.accessToken as string;

    expect(
      (
        await app.inject({
          method: "PATCH",
          url: "/api/v1/auth/me",
          payload: { name: "Grace" },
        })
      ).statusCode,
    ).toBe(401);

    const invalid = await app.inject({
      method: "PATCH",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${token}` },
      payload: { name: "" },
    });
    expect(invalid.statusCode).toBe(422);

    const updated = await app.inject({
      method: "PATCH",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${token}` },
      payload: { name: "Grace Hopper" },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().data.name).toBe("Grace Hopper");
  });

  it("rotates refresh tokens and revokes the family on replay", async () => {
    const registered = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: registerPayload,
    });
    const oldToken = refreshTokenOf(registered.headers as Record<string, unknown>);
    expect(oldToken).toBeTruthy();

    const refreshed = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: `vynzo_refresh=${oldToken}` },
    });
    expect(refreshed.statusCode).toBe(200);
    const newToken = refreshTokenOf(refreshed.headers as Record<string, unknown>);
    expect(newToken).not.toBe(oldToken);
    expect(fixture.sessions[1]?.rotatedFrom).toBeTruthy();

    const replay = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: `vynzo_refresh=${oldToken}` },
    });
    expect(replay.statusCode).toBe(401);
    expect(fixture.sessions.every((session) => session.revokedAt !== null)).toBe(true);

    const replayNew = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: `vynzo_refresh=${newToken}` },
    });
    expect(replayNew.statusCode).toBe(401);
  });

  it("logs out, clears the cookie and blocks later refresh", async () => {
    const registered = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: registerPayload,
    });
    const token = refreshTokenOf(registered.headers as Record<string, unknown>);

    const logout = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { cookie: `vynzo_refresh=${token}` },
    });
    expect(logout.statusCode).toBe(200);
    expect(logout.json()).toEqual({
      data: null,
      message: "Signed out successfully",
    });
    expect(setCookieOf(logout.headers as Record<string, unknown>)).toMatch(/Max-Age=0/);
    expect(fixture.sessions.every((session) => session.revokedAt !== null)).toBe(true);

    const refreshed = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: `vynzo_refresh=${token}` },
    });
    expect(refreshed.statusCode).toBe(401);
  });

  it("reports health with DB connectivity and never enumerates collections", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.database).toBe("up");
    expect(JSON.stringify(response.json())).not.toContain("tables");

    const downApp = await buildApp({
      repository: fixture.repository,
      checkDb: () => false,
      registerDocs: false,
    });
    const down = await downApp.inject({ method: "GET", url: "/api/v1/health" });
    expect(down.statusCode).toBe(503);
    expect(down.json().error.code).toBe("unavailable");
    await downApp.close();
  });
});
