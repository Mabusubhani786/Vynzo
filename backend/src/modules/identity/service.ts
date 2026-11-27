import { randomUUID } from "node:crypto";
import { getEnv } from "../../config/env.ts";
import { hashPassword, verifyPassword } from "../../shared/auth/password.ts";
import { createRefreshToken, generateAccessToken, hashToken } from "../../shared/auth/token.ts";
import { AppError } from "../../shared/errors/index.ts";
import type { IdentityRepository, IssuedAuth, PublicUser, UserRecord } from "./types.ts";

export const toPublicUser = (user: PublicUser): PublicUser => ({
  id: user.id,
  user_id: user.user_id,
  workspace_id: user.workspace_id,
  role_codes: user.role_codes,
  role_id: user.role_id,
  role_name: user.role_name,
  app_name: user.app_name,
  name: user.name,
  email: user.email,
  first_name: user.first_name,
  middle_name: user.middle_name,
  last_name: user.last_name,
  user_name: user.user_name,
  avatar: user.avatar,
  is_active: user.is_active,
  created_date: user.created_date,
  updated_date: user.updated_date,
  created_by: user.created_by,
  updated_by: user.updated_by,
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
    user_data: {
      user_id: user.user_id,
      role_codes: user.role_codes,
      role_id: user.role_id,
      role_name: user.role_name,
      name: user.name,
      email: user.email,
    },
  });
  const refresh = createRefreshToken();
  await repo.createSession({
    userId: user.id,
    tokenHash: hashToken(refresh.token),
    accessToken: access.token,
    refreshToken: refresh.token,
    expireDate: refresh.expiresAt,
    limit: getEnv().RATE_LIMIT_MAX,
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

/** Used by invitation activation to issue the same session shape as login. */
export const issueAuthForUser = (repo: IdentityRepository, user: UserRecord): Promise<IssuedAuth> =>
  issueTokens(repo, user);

export const register = async (
  repo: IdentityRepository,
  input: { name: string; email: string; password: string },
): Promise<IssuedAuth> => {
  const email = input.email.trim().toLowerCase();
  if (await repo.findUserByEmail(email)) {
    throw new AppError(409, "conflict", "Account already exists");
  }
  const userId = randomUUID();
  const workspaceId = randomUUID();
  const user = await repo.createUser({
    name: input.name.trim(),
    email,
    passwordHash: await hashPassword(input.password),
    user_id: userId,
    workspace_id: workspaceId,
  });
  await repo.createWorkspace({
    app_name: "vynzo",
    workspace_id: workspaceId,
    name: `${input.name.trim()}'s Workspace`,
    owner_user_id: userId,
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

export const changePassword = async (
  repo: IdentityRepository,
  userId: string,
  input: { current_password: string; new_password: string },
): Promise<void> => {
  const user = await repo.findUserById(userId);
  if (!user || !(await verifyPassword(input.current_password, user.passwordHash))) {
    throw new AppError(401, "unauthorized", "Invalid credentials");
  }
  await repo.updatePasswordHash(userId, await hashPassword(input.new_password));
};

export const updateProfile = async (
  repo: IdentityRepository,
  userId: string,
  patch: { name?: string },
): Promise<PublicUser> => {
  const user = await repo.findUserById(userId);
  if (!user) throw new AppError(401, "unauthorized", "Unauthorized");
  const updated = await repo.updateUser(userId, {
    ...patch,
    updated_by: user.user_name,
  });
  return toPublicUser(updated ?? user);
};
