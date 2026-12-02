import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "@/app/build_app.ts";
import identityController from "@/controllers/identity.controller.ts";
import type { UserRecord } from "@/schemas/types/user.types.ts";
import { generateAccessToken } from "@/shared/auth/token.ts";

const user = { id: "test-id", user_id: "member", email: "test@example.test", is_active: true } as UserRecord;
const authorization = `Bearer ${generateAccessToken({ sub: user.id, user_name: user.email }).token}`;
let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("project productivity routes", () => {
  it("requires authentication for saved views and attachment downloads", async () => {
    app = await buildApp({ registerDocs: false });
    for (const url of [
      "/api/v1/projects/project/saved-views",
      "/api/v1/tasks/task/attachments/attachment",
    ]) {
      expect((await app.inject({ url })).statusCode).toBe(401);
    }
  });

  it("rejects an unrecognized saved view filter before looking up project data", async () => {
    vi.spyOn(identityController, "findUserById").mockResolvedValue(user);
    app = await buildApp({ registerDocs: false });
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/projects/project/saved-views",
      headers: { authorization },
      payload: { name: "Filtered", filters: { workspace_id: "another-workspace" } },
    });
    expect(response.statusCode).toBe(422);
  });

  it("rejects a sprint whose end date precedes its start date", async () => {
    vi.spyOn(identityController, "findUserById").mockResolvedValue(user);
    app = await buildApp({ registerDocs: false });
    const response = await app.inject({
      method: "PATCH",
      url: "/api/v1/projects/project/planning",
      headers: { authorization },
      payload: {
        expected_revision: 0,
        change: {
          action: "save_sprint",
          sprint: { sprint_id: "sprint", name: "First sprint", start: "2026-11-11", end: "2026-11-01", status: "planned" },
        },
      },
    });
    expect(response.statusCode).toBe(422);
  });
});
