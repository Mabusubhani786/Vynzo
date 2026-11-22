import { randomUUID } from "node:crypto";
import type { IdentityRepository, SessionRecord, UserRecord } from "./types.ts";

/** In-memory repository for tests and OpenAPI generation; no MongoDB required. */
export const createMemoryRepository = () => {
  const users: UserRecord[] = [];
  const sessions: SessionRecord[] = [];

  const repository: IdentityRepository = {
    findUserByEmail: async (email) => users.find((user) => user.email === email) ?? null,
    findUserById: async (id) => users.find((user) => user.id === id) ?? null,
    createUser: async (input) => {
      const user: UserRecord = {
        id: randomUUID(),
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      return user;
    },
    updateUser: async (id, patch) => {
      const user = users.find((item) => item.id === id);
      if (!user || !patch.name) return null;
      user.name = patch.name;
      return user;
    },
    createSession: async (input) => {
      sessions.push({
        id: randomUUID(),
        userId: input.userId,
        tokenHash: input.tokenHash,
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

  return { repository, users, sessions };
};
