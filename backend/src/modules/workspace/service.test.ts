import { describe, expect, it } from "vitest";
import { createMemoryWorkspaceRepository } from "./memory.workspace.repository.ts";
import {
  acceptInvitation,
  createInvitation,
  createWorkspace,
  getWorkspace,
  listMembers,
  revokeInvitation,
  validateInvitation,
} from "./service.ts";

const owner = { user_id: "owner-1", email: "owner@example.com" };
const invitee = { user_id: "member-1", email: "member@example.com" };

const setup = async () => {
  const fixture = createMemoryWorkspaceRepository();
  const workspace = await createWorkspace(fixture.repository, owner, { name: "Team" });
  return { ...fixture, workspace };
};

describe("workspace service", () => {
  it("makes the creator an owner member and hides the workspace from non-members", async () => {
    const { repository, workspace } = await setup();
    expect((await listMembers(repository, owner, workspace.workspace_id))[0]?.role_code).toBe(
      "OWNER",
    );
    await expect(getWorkspace(repository, invitee, workspace.workspace_id)).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("rejects a duplicate active invitation with 409", async () => {
    const { repository, workspace } = await setup();
    await createInvitation(repository, owner, workspace.workspace_id, {
      email: invitee.email,
      role_code: "EMPLOYEE",
    });
    await expect(
      createInvitation(repository, owner, workspace.workspace_id, {
        email: "MEMBER@EXAMPLE.COM",
        role_code: "EMPLOYEE",
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("accepts once, is email-bound, and blocks a second use", async () => {
    const { repository, workspace } = await setup();
    const { token } = await createInvitation(repository, owner, workspace.workspace_id, {
      email: invitee.email,
      role_code: "EMPLOYEE",
    });
    expect((await validateInvitation(repository, token)).email).toBe(invitee.email);
    await expect(
      acceptInvitation(repository, { ...invitee, email: "other@example.com" }, token),
    ).rejects.toMatchObject({ statusCode: 403 });

    await acceptInvitation(repository, invitee, token);
    expect((await listMembers(repository, owner, workspace.workspace_id)).some((m) => m.user_id === invitee.user_id)).toBe(true);
    await expect(acceptInvitation(repository, invitee, token)).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("revokes a pending invitation so it can no longer be accepted", async () => {
    const { repository, workspace } = await setup();
    const { invitation, token } = await createInvitation(repository, owner, workspace.workspace_id, {
      email: invitee.email,
      role_code: "EMPLOYEE",
    });
    await revokeInvitation(repository, owner, workspace.workspace_id, invitation.invitation_id);
    await expect(acceptInvitation(repository, invitee, token)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});
