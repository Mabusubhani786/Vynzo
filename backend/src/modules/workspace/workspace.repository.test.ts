import { describe, expect, it } from "vitest";
import Invitation from "./invitation.model.ts";
import WorkspaceMembership from "./workspace-membership.model.ts";
import { createMemoryWorkspaceRepository } from "./memory.workspace.repository.ts";

const inviteInput = (overrides: Record<string, unknown> = {}) => ({
  invitation_id: "inv-1",
  workspace_id: "ws-1",
  email: "member@example.com",
  role_code: "EMPLOYEE",
  token_hash: "hash-1",
  expires_at: new Date(Date.now() + 60_000),
  invited_by: "owner-1",
  ...overrides,
});

describe("workspace persistence", () => {
  it("uses singular collections with scoped unique indexes", () => {
    expect(Invitation.collection.collectionName).toBe("invitation");
    expect(WorkspaceMembership.collection.collectionName).toBe("workspace_membership");
    expect(
      WorkspaceMembership.schema.indexes().some(
        ([keys, options]) =>
          JSON.stringify(keys) ===
            JSON.stringify({ app_name: 1, workspace_id: 1, user_id: 1 }) &&
          options?.unique === true,
      ),
    ).toBe(true);
  });

  it("creates a workspace and makes the creator an active owner member", async () => {
    const { repository: repo } = createMemoryWorkspaceRepository();
    const workspace = await repo.createWorkspace({
      workspace_id: "ws-1",
      app_name: "vynzo",
      name: "Team",
      owner_user_id: "owner-1",
    });
    await repo.addMembership({
      workspace_id: workspace.workspace_id,
      user_id: "owner-1",
      role_code: "OWNER",
    });

    expect(workspace.status).toBe("active");
    expect(await repo.hasActiveMembership("ws-1", "owner-1")).toBe(true);
    expect((await repo.listMembers("ws-1"))[0]?.role_code).toBe("OWNER");
  });

  it("lists only workspaces the user belongs to or owns", async () => {
    const { repository: repo } = createMemoryWorkspaceRepository();
    await repo.createWorkspace({
      workspace_id: "ws-1",
      app_name: "vynzo",
      name: "Mine",
      owner_user_id: "owner-1",
    });
    await repo.createWorkspace({
      workspace_id: "ws-2",
      app_name: "vynzo",
      name: "Theirs",
      owner_user_id: "other-1",
    });

    const mine = await repo.listWorkspacesForUser("vynzo", "owner-1");
    expect(mine.map((workspace) => workspace.workspace_id)).toEqual(["ws-1"]);
  });

  it("exposes active invitations and removes them once accepted", async () => {
    const { repository: repo } = createMemoryWorkspaceRepository();
    await repo.createInvitation(inviteInput());
    expect(await repo.findActiveInvitationByEmail("ws-1", "MEMBER@EXAMPLE.COM")).not.toBeNull();

    await repo.markInvitationAccepted("inv-1");
    expect(await repo.findActiveInvitationByEmail("ws-1", "member@example.com")).toBeNull();
  });
});
