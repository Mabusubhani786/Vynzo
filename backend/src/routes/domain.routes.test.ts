import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "@/app/build_app.ts";
import identityController from "@/controllers/identity.controller.ts";
import type { MemberRecord } from "@/schemas/types/member.types.ts";
import { generateAccessToken } from "@/shared/auth/token.ts";

const member = {
  id: "test-id", member_id: "member", email: "member@example.test", is_active: true,
} as MemberRecord;
const authorization = `Bearer ${generateAccessToken({ sub: member.id, member_name: member.email }).token}`;
let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("project board", () => {
  it("requires authentication before looking up the board", async () => {
    app = await buildApp({ registerDocs: false });
    const response = await app.inject({ url: "/api/v1/projects/project/board" });
    expect(response.statusCode).toBe(401);
  });

  it("requires a valid position and expected version to move a task", async () => {
    vi.spyOn(identityController, "findMemberById").mockResolvedValue(member);
    app = await buildApp({ registerDocs: false });
    const response = await app.inject({
      method: "PATCH",
      url: "/api/v1/tasks/task/move",
      headers: { authorization },
      payload: { column_id: "column", position: -1, expected_version: 1 },
    });
    expect(response.statusCode).toBe(422);
  });

  it("rejects permissions outside the project role allow-list", async () => {
    vi.spyOn(identityController, "findMemberById").mockResolvedValue(member);
    app = await buildApp({ registerDocs: false });
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/projects/project/roles",
      headers: { authorization },
      payload: { name: "Workspace owner", permissions: ["manage_workspace"] },
    });
    expect(response.statusCode).toBe(422);
  });
});
