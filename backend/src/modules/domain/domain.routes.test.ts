import { beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app/build-app.ts";
import { createMemoryRepository } from "../identity/memory.repository.ts";
import { createMemoryWorkspaceRepository } from "../workspace/memory.workspace.repository.ts";
import { createMemoryDomainRepository } from "./memory.domain.repository.ts";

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

const bootstrap = async () => {
  const token = await register("owner@example.com");
  const ws = await app.inject({
    method: "POST",
    url: "/api/v1/workspaces",
    headers: bearer(token),
    payload: { name: "Team" },
  });
  const workspaceId = ws.json().data.workspace_id as string;
  const project = await app.inject({
    method: "POST",
    url: `/api/v1/workspaces/${workspaceId}/projects`,
    headers: bearer(token),
    payload: { name: "App", initial_team_name: "Core" },
  });
  return { token, workspaceId, project: project.json().data };
};

beforeEach(async () => {
  app = await buildApp({
    repository: createMemoryRepository().repository,
    workspaceRepository: createMemoryWorkspaceRepository().repository,
    domainRepository: createMemoryDomainRepository().repository,
    checkDb: () => true,
  });
});

describe("project / team / board / task flow", () => {
  it("bootstraps a project with one team, a board and four default columns", async () => {
    const { token, project } = await bootstrap();
    expect(project.team_ids).toHaveLength(1);
    expect(project.primary_board_id).toBeTruthy();

    const board = await app.inject({
      method: "GET",
      url: `/api/v1/projects/${project.project_id}/board`,
      headers: bearer(token),
    });
    expect(board.statusCode).toBe(200);
    expect(board.json().data.columns.map((c: { name: string }) => c.name)).toEqual([
      "To Do",
      "In Progress",
      "Review",
      "Done",
    ]);

    const teams = await app.inject({
      method: "GET",
      url: `/api/v1/projects/${project.project_id}/teams`,
      headers: bearer(token),
    });
    expect(teams.json().data).toHaveLength(1);
  });

  it("embeds workspace members from S1 membership writes", async () => {
    const { token, workspaceId } = await bootstrap();
    const ws = await app.inject({
      method: "GET",
      url: `/api/v1/workspaces/${workspaceId}`,
      headers: bearer(token),
    });
    const embedded = ws.json().data.workspace_members_ids as Array<{ role_code: string }>;
    expect(embedded.some((m) => m.role_code === "OWNER")).toBe(true);
  });

  it("requires an eligible team and rejects a stale version", async () => {
    const { token, project } = await bootstrap();
    const board = await app.inject({
      method: "GET",
      url: `/api/v1/projects/${project.project_id}/board`,
      headers: bearer(token),
    });
    const columnId = board.json().data.columns[0].column_id as string;
    const teamId = project.team_ids[0] as string;

    const bad = await app.inject({
      method: "POST",
      url: `/api/v1/projects/${project.project_id}/tasks`,
      headers: bearer(token),
      payload: { column_id: columnId, team_id: "not-a-team", title: "Bad" },
    });
    expect(bad.statusCode).toBe(422);

    const created = await app.inject({
      method: "POST",
      url: `/api/v1/projects/${project.project_id}/tasks`,
      headers: bearer(token),
      payload: { column_id: columnId, team_id: teamId, title: "First task" },
    });
    expect(created.statusCode).toBe(201);
    const taskId = created.json().data.task_id as string;

    const stale = await app.inject({
      method: "PATCH",
      url: `/api/v1/tasks/${taskId}`,
      headers: bearer(token),
      payload: { title: "Changed", expected_version: 99 },
    });
    expect(stale.statusCode).toBe(409);

    const good = await app.inject({
      method: "PATCH",
      url: `/api/v1/tasks/${taskId}`,
      headers: bearer(token),
      payload: { title: "Changed", expected_version: 1 },
    });
    expect(good.statusCode).toBe(200);
    expect(good.json().data.version).toBe(2);
  });

  it("returns 404-safe for a non-member and blocks deleting a non-empty column", async () => {
    const { token, project } = await bootstrap();
    const outsider = await register("outsider@example.com");
    expect(
      (await app.inject({
        method: "GET",
        url: `/api/v1/projects/${project.project_id}`,
        headers: bearer(outsider),
      })).statusCode,
    ).toBe(404);

    const board = await app.inject({
      method: "GET",
      url: `/api/v1/projects/${project.project_id}/board`,
      headers: bearer(token),
    });
    const columnId = board.json().data.columns[0].column_id as string;
    await app.inject({
      method: "POST",
      url: `/api/v1/projects/${project.project_id}/tasks`,
      headers: bearer(token),
      payload: { column_id: columnId, team_id: project.team_ids[0], title: "Blocker" },
    });
    expect(
      (await app.inject({
        method: "DELETE",
        url: `/api/v1/columns/${columnId}`,
        headers: bearer(token),
      })).statusCode,
    ).toBe(409);
  });
});
