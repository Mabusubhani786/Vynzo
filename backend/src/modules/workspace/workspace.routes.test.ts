import { beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app/build-app.ts";
import { createMemoryRepository } from "../identity/memory.repository.ts";
import { createMemoryWorkspaceRepository } from "./memory.workspace.repository.ts";

let app: FastifyInstance;

const register = async (email: string) => {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: { name: email.split("@")[0] ?? "User", email, password: "correct-horse" },
  });
  return response.json().data.access_token as string;
};

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

beforeEach(async () => {
  app = await buildApp({
    repository: createMemoryRepository().repository,
    workspaceRepository: createMemoryWorkspaceRepository().repository,
    checkDb: () => true,
  });
});

describe("workspace HTTP flow", () => {
  it("owner creates workspace, invites a member, invitee accepts with the right role", async () => {
    const ownerToken = await register("owner@example.com");
    const memberToken = await register("member@example.com");

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces",
      headers: bearer(ownerToken),
      payload: { name: "Team" },
    });
    expect(created.statusCode).toBe(201);
    const workspaceId = created.json().data.workspace_id as string;

    const invited = await app.inject({
      method: "POST",
      url: `/api/v1/workspaces/${workspaceId}/invitations`,
      headers: bearer(ownerToken),
      payload: { email: "member@example.com", role_code: "EMPLOYEE" },
    });
    expect(invited.statusCode).toBe(201);
    const token = invited.json().data.token as string;
    expect(token).toBeTruthy();
    expect(JSON.stringify(invited.json())).not.toContain("token_hash");

    const validated = await app.inject({
      method: "GET",
      url: `/api/v1/invitations/${token}`,
    });
    expect(validated.statusCode).toBe(200);
    expect(validated.json().data.role_code).toBe("EMPLOYEE");

    const accepted = await app.inject({
      method: "POST",
      url: `/api/v1/invitations/${token}/accept`,
      headers: bearer(memberToken),
    });
    expect(accepted.statusCode).toBe(200);

    const members = await app.inject({
      method: "GET",
      url: `/api/v1/workspaces/${workspaceId}/members`,
      headers: bearer(ownerToken),
    });
    expect(members.statusCode).toBe(200);
    expect(members.json().data.map((m: { role_code: string }) => m.role_code)).toEqual([
      "OWNER",
      "EMPLOYEE",
    ]);
  });

  it("accepts EMPLOYEE invitations and rejects legacy member and viewer roles", async () => {
    const ownerToken = await register("owner@example.com");
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces",
      headers: bearer(ownerToken),
      payload: { name: "Team" },
    });
    const workspaceId = created.json().data.workspace_id as string;

    const invited = await app.inject({
      method: "POST",
      url: `/api/v1/workspaces/${workspaceId}/invitations`,
      headers: bearer(ownerToken),
      payload: { email: "employee@example.com", role_code: "EMPLOYEE" },
    });
    expect(invited.statusCode).toBe(201);

    for (const role_code of ["MEMBER", "VIEWER"]) {
      const rejected = await app.inject({
        method: "POST",
        url: `/api/v1/workspaces/${workspaceId}/invitations`,
        headers: bearer(ownerToken),
        payload: { email: `legacy-${role_code}@example.com`, role_code },
      });
      expect(rejected.statusCode).toBe(422);
    }
  });

  it("returns 404-safe for a non-member and blocks a second accept", async () => {
    const ownerToken = await register("owner@example.com");
    const memberToken = await register("member@example.com");
    const outsiderToken = await register("outsider@example.com");

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/workspaces",
      headers: bearer(ownerToken),
      payload: { name: "Team" },
    });
    const workspaceId = created.json().data.workspace_id as string;

    expect(
      (await app.inject({
        method: "GET",
        url: `/api/v1/workspaces/${workspaceId}`,
        headers: bearer(outsiderToken),
      })).statusCode,
    ).toBe(404);

    const invited = await app.inject({
      method: "POST",
      url: `/api/v1/workspaces/${workspaceId}/invitations`,
      headers: bearer(ownerToken),
      payload: { email: "member@example.com", role_code: "EMPLOYEE" },
    });
    const token = invited.json().data.token as string;

    expect(
      (await app.inject({
        method: "POST",
        url: `/api/v1/invitations/${token}/accept`,
        headers: bearer(memberToken),
      })).statusCode,
    ).toBe(200);
    expect(
      (await app.inject({
        method: "POST",
        url: `/api/v1/invitations/${token}/accept`,
        headers: bearer(memberToken),
      })).statusCode,
    ).toBe(404);
  });
});
