import { randomUUID } from "node:crypto";
import type {
  InvitationRecord,
  MembershipRecord,
  WorkspaceRecord,
  WorkspaceRepository,
} from "./types.ts";

/** In-memory workspace repository for tests and OpenAPI generation. */
export const createMemoryWorkspaceRepository = () => {
  const workspaces: WorkspaceRecord[] = [];
  const memberships: MembershipRecord[] = [];
  const invitations: InvitationRecord[] = [];

  const repository: WorkspaceRepository = {
    createWorkspace: async (input) => {
      const record: WorkspaceRecord = {
        workspace_id: input.workspace_id,
        app_name: input.app_name,
        name: input.name,
        owner_user_id: input.owner_user_id,
        status: "active",
        workspace_members_ids: [],
        project_ids: [],
      };
      workspaces.push(record);
      return record;
    },
    findWorkspaceById: async (workspace_id, app_name) =>
      workspaces.find(
        (workspace) =>
          workspace.workspace_id === workspace_id && workspace.app_name === app_name,
      ) ?? null,
    listWorkspacesForUser: async (app_name, user_id) =>
      workspaces.filter(
        (workspace) =>
          workspace.app_name === app_name &&
          (workspace.owner_user_id === user_id ||
            memberships.some(
              (membership) =>
                membership.workspace_id === workspace.workspace_id &&
                membership.user_id === user_id &&
                membership.status === "active",
            )),
      ),
    updateWorkspace: async (workspace_id, patch) => {
      const workspace = workspaces.find((item) => item.workspace_id === workspace_id);
      if (!workspace) return null;
      if (patch.name !== undefined) workspace.name = patch.name;
      if (patch.description !== undefined) workspace.description = patch.description;
      return workspace;
    },
    listMembers: async (workspace_id) =>
      memberships.filter(
        (membership) =>
          membership.workspace_id === workspace_id && membership.status === "active",
      ),
    addMembership: async (input) => {
      const workspace = workspaces.find((item) => item.workspace_id === input.workspace_id);
      if (workspace) {
        const embedded = workspace.workspace_members_ids.find(
          (member) => member.user_id === input.user_id,
        );
        if (embedded) {
          embedded.role_code = input.role_code;
          embedded.status = "active";
        } else {
          workspace.workspace_members_ids.push({
            user_id: input.user_id,
            role_code: input.role_code,
            status: "active",
            joined_date: new Date().toISOString(),
          });
        }
      }
      const existing = memberships.find(
        (membership) =>
          membership.workspace_id === input.workspace_id &&
          membership.user_id === input.user_id,
      );
      if (existing) {
        existing.role_code = input.role_code;
        existing.status = "active";
        return;
      }
      memberships.push({
        workspace_id: input.workspace_id,
        user_id: input.user_id,
        role_code: input.role_code,
        status: "active",
      });
    },
    hasActiveMembership: async (workspace_id, user_id) =>
      memberships.some(
        (membership) =>
          membership.workspace_id === workspace_id &&
          membership.user_id === user_id &&
          membership.status === "active",
      ),
    createInvitation: async (input) => {
      const record: InvitationRecord = {
        invitation_id: input.invitation_id,
        workspace_id: input.workspace_id,
        email: input.email,
        first_name: input.first_name ?? "Invited",
        last_name: input.last_name ?? "User",
        role_code: input.role_code,
        token_hash: input.token_hash,
        temp_password_hash: input.temp_password_hash ?? "",
        invited_by_name: input.invited_by_name ?? "The workspace owner",
        expires_at: input.expires_at,
        revoked_at: null,
        accepted_at: null,
        invited_by: input.invited_by,
      };
      invitations.push(record);
      return record;
    },
    findActiveInvitationByEmail: async (workspace_id, email) =>
      invitations.find(
        (invitation) =>
          invitation.workspace_id === workspace_id &&
          invitation.email === email.toLowerCase() &&
          !invitation.revoked_at &&
          !invitation.accepted_at,
      ) ?? null,
    findInvitationByTokenHash: async (token_hash) =>
      invitations.find((invitation) => invitation.token_hash === token_hash) ?? null,
    findInvitationById: async (invitation_id) =>
      invitations.find((invitation) => invitation.invitation_id === invitation_id) ?? null,
    revokeInvitation: async (invitation_id) => {
      const invitation = invitations.find((item) => item.invitation_id === invitation_id);
      if (invitation && !invitation.revoked_at) invitation.revoked_at = new Date();
    },
    markInvitationAccepted: async (invitation_id) => {
      const invitation = invitations.find((item) => item.invitation_id === invitation_id);
      if (invitation) invitation.accepted_at = new Date();
    },
    listInvitations: async (workspace_id) =>
      invitations.filter((invitation) => invitation.workspace_id === workspace_id),
    resendInvitation: async (input) => {
      const invitation = invitations.find((item) => item.invitation_id === input.invitation_id);
      if (!invitation || invitation.accepted_at || invitation.revoked_at) return null;
      invitation.token_hash = input.token_hash;
      invitation.temp_password_hash = input.temp_password_hash;
      invitation.expires_at = input.expires_at;
      return invitation;
    },
    acceptInvitationAtomic: async (input) => {
      const invitation = invitations.find((item) => item.invitation_id === input.invitation_id);
      if (!invitation || invitation.accepted_at || invitation.revoked_at) return false;
      invitation.accepted_at = new Date();
      await repository.addMembership(input);
      return true;
    },
    activateInvitationAtomic: async (input) => {
      const invitation = invitations.find((item) => item.invitation_id === input.invitation_id);
      if (!invitation || invitation.accepted_at || invitation.revoked_at) return false;
      invitation.accepted_at = new Date();
      await repository.addMembership(input);
      return true;
    },
  };

  return { repository, workspaces, memberships, invitations };
};
