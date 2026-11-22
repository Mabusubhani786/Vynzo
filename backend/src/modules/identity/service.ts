import { randomUUID } from "node:crypto";
import { getEnv } from "../../config/env.ts";
import { hashPassword, verifyPassword } from "../../shared/auth/password.ts";
import { createRefreshToken, generateAccessToken, hashToken } from "../../shared/auth/token.ts";
import { AppError } from "../../shared/errors/index.ts";
import type { IdentityRepository, IssuedAuth, PublicUser, UserRecord } from "./types.ts";

export const toPublicUser = (user: PublicUser): PublicUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

const issueTokens = async (
  repo: IdentityRepository,
  user: UserRecord,
  familyId: string = randomUUID(),
  rotatedFrom: string | null = null,
): Promise<IssuedAuth> => {
  const access = generateAccessToken({
    sub: user.id,
    user_name: user.email,
    user_data: { name: user.name, email: user.email },
  });
  const refresh = createRefreshToken();
  await repo.createSession({
    userId: user.id,
    tokenHash: hashToken(refresh.token),
    rotatedFrom,
    familyId,
    expiresAt: refresh.expiresAt,
  });
  return {
    user: toPublicUser(user),
    accessToken: access.token,
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt,
    maxAge: getEnv().JWT_REFRESH_EXPIRES_IN_SECONDS,
  };
};

export const register = async (
  repo: IdentityRepository,
  input: { name: string; email: string; password: string },
): Promise<IssuedAuth> => {
  const email = input.email.trim().toLowerCase();
  if (await repo.findUserByEmail(email)) {
    throw new AppError(409, "conflict", "Account already exists");
  }
  const user = await repo.createUser({
    name: input.name.trim(),
    email,
    passwordHash: await hashPassword(input.password),
  });
  return issueTokens(repo, user);
};

export const login = async (
  repo: IdentityRepository,
  input: { email: string; password: string },
): Promise<IssuedAuth> => {
  const user = await repo.findUserByEmail(input.email.trim().toLowerCase());
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new AppError(401, "unauthorized", "Invalid credentials");
  }
  return issueTokens(repo, user);
};

export const refresh = async (
  repo: IdentityRepository,
  token: string,
): Promise<IssuedAuth> => {
  const tokenHash = hashToken(token);
  const session = await repo.findSessionByTokenHash(tokenHash);
  if (!session) throw new AppError(401, "unauthorized", "Unauthorized");
  if (session.revokedAt) {
    // A revoked token being replayed may mean it was stolen.
    await repo.revokeFamily(session.familyId);
    throw new AppError(401, "unauthorized", "Unauthorized");
  }
  if (session.expiresAt.getTime() <= Date.now()) {
    await repo.revokeSession(session.id);
    throw new AppError(401, "unauthorized", "Unauthorized");
  }
  const user = await repo.findUserById(session.userId);
  if (!user) throw new AppError(401, "unauthorized", "Unauthorized");
  await repo.revokeSession(session.id);
  return issueTokens(repo, user, session.familyId, tokenHash);
};

export const logout = async (repo: IdentityRepository, token: string): Promise<void> => {
  if (!token) return;
  const session = await repo.findSessionByTokenHash(hashToken(token));
  if (session) await repo.revokeSession(session.id);
};

export const updateProfile = async (
  repo: IdentityRepository,
  userId: string,
  patch: { name?: string },
): Promise<PublicUser> => {
  const user = await repo.findUserById(userId);
  if (!user) throw new AppError(401, "unauthorized", "Unauthorized");
  const updated = await repo.updateUser(userId, patch);
  return toPublicUser(updated ?? user);
};
