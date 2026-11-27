import { randomUUID } from "node:crypto";
import type { IdentityRepository, SessionRecord, UserRecord } from "./types.ts";

/** In-memory repository for tests and OpenAPI generation; no MongoDB required. */
export const createMemoryRepository = () => {
  const users: UserRecord[] = [];
  const sessions: SessionRecord[] = [];
  const workspaces: Array<{ workspace_id: string; owner_user_id: string }> = [];

  const repository: IdentityRepository = {
    findUserByEmail: async (email) => users.find((user) => user.email === email) ?? null,
    findUserById: async (id) => users.find((user) => user.id === id) ?? null,
    createUser: async (input) => {
      const user: UserRecord = {
        id: randomUUID(),
        user_id: input.user_id,
        workspace_id: input.workspace_id,
        role_codes: ["EMPLOYEE"],
        role_id: "",
        role_name: "Employee",
        app_name: "vynzo",
        name: input.name,
        email: input.email,
        first_name: undefined,
        middle_name: undefined,
        last_name: undefined,
        user_name: input.email,
        avatar: undefined,
        is_active: true,
        created_date: undefined,
        updated_date: undefined,
        created_by: undefined,
        updated_by: undefined,
        passwordHash: input.passwordHash,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      return user;
    },
    updatePasswordHash: async (id, passwordHash) => {
      const user = users.find((item) => item.id === id);
      if (user) user.passwordHash = passwordHash;
    },
    createWorkspace: async (input) => {
      workspaces.push({
        workspace_id: input.workspace_id,
        owner_user_id: input.owner_user_id,
      });
    },
    updateUser: async (id, patch) => {
      const user = users.find((item) => item.id === id);
      if (!user) return null;
      if (patch.name !== undefined) user.name = patch.name;
      if (patch.updated_by !== undefined) user.updated_by = patch.updated_by;
      return user;
    },
    createSession: async (input) => {
      sessions.push({
        id: randomUUID(),
        userId: input.userId,
        tokenHash: input.tokenHash,
        accessToken: input.accessToken,
        refreshToken: input.refreshToken,
        expireDate: input.expireDate,
        limit: input.limit,
        rotatedFrom: input.rotatedFrom,
        familyId: input.familyId,
        expiresAt: input.expiresAt,
        revokedAt: null,
      });
    },
    findSessionByTokenHash: async (tokenHash) =>
      sessions.find((session) => session.tokenHash === tokenHash) ?? null,
    revokeSession: async (id) => {
      const session = sessions.find((item) => item.id === id);
      if (session) session.revokedAt = new Date();
    },
    revokeFamily: async (familyId) => {
      for (const session of sessions) {
        if (session.familyId === familyId && !session.revokedAt) session.revokedAt = new Date();
      }
    },
  };

  return { repository, users, sessions, workspaces };
};
