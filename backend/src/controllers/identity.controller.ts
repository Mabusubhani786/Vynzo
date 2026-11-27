import { randomUUID } from "node:crypto";
import RestController from "@/helper/rest.controller.ts";
import { getEnv } from "@/config/env.ts";
import { hashPassword, verifyPassword } from "@/shared/auth/password.ts";
import { createRefreshToken, generateAccessToken, hashToken } from "@/shared/auth/token.ts";
import { AppError } from "@/shared/errors/index.ts";
import {
  User,
  createIdentityWorkspace,
  createUser,
  findUserByEmail,
  findUserById,
  updatePasswordHash,
  updateUser,
} from "@/schemas/collections/user.schema.ts";
import {
  createSession,
  findSessionByTokenHash,
  revokeFamily,
  revokeSession,
} from "@/schemas/collections/user-auth-token.schema.ts";
import type {
  IssuedAuth,
  PublicUser,
  UserRecord,
} from "@/schemas/types/user.types.ts";

class IdentityController extends RestController<UserRecord, Partial<UserRecord>> {
  protected override readonly model = User;

  constructor() {
    super({
      tableName: "user",
      schema: "user",
      lookupID: "_id",
    });
  }

  toPublicUser(user: PublicUser): PublicUser {
    return {
      id: user.id,
      user_id: user.user_id,
      workspace_id: user.workspace_id,
      role_code: user.role_code,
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
    };
  }

  private async issueTokens(
    user: UserRecord,
    familyId: string = randomUUID(),
    rotatedFrom: string | null = null,
  ): Promise<IssuedAuth> {
    const access = generateAccessToken({
      sub: user.id,
      user_name: user.email,
      user_data: {
        user_id: user.user_id,
        role_code: user.role_code,
        role_id: user.role_id,
        role_name: user.role_name,
        name: user.name,
        email: user.email,
      },
    });
    const refresh = createRefreshToken();
    await createSession({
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
      user: this.toPublicUser(user),
      accessToken: access.token,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      maxAge: getEnv().JWT_REFRESH_EXPIRES_IN_SECONDS,
    };
  }

  /** Used by invitation activation to issue the same session shape as login. */
  issueAuthForUser(user: UserRecord): Promise<IssuedAuth> {
    return this.issueTokens(user);
  }

  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<IssuedAuth> {
    const email = input.email.trim().toLowerCase();
    if (await findUserByEmail(email)) {
      throw new AppError(409, "conflict", "Account already exists");
    }
    const userId = randomUUID();
    const workspaceId = randomUUID();
    const user = await createUser({
      name: input.name.trim(),
      email,
      passwordHash: await hashPassword(input.password),
      user_id: userId,
      workspace_id: workspaceId,
    });
    await createIdentityWorkspace({
      app_name: "vynzo",
      workspace_id: workspaceId,
      name: `${input.name.trim()}'s Workspace`,
      owner_user_id: userId,
    });
    return this.issueTokens(user);
  }

  async login(input: { email: string; password: string }): Promise<IssuedAuth> {
    const user = await findUserByEmail(input.email.trim().toLowerCase());
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new AppError(401, "unauthorized", "Invalid credentials");
    }
    return this.issueTokens(user);
  }

  async refresh(token: string): Promise<IssuedAuth> {
    const tokenHash = hashToken(token);
    const session = await findSessionByTokenHash(tokenHash);
    if (!session) throw new AppError(401, "unauthorized", "Unauthorized");
    if (session.revokedAt) {
      // A revoked token being replayed may mean it was stolen.
      await revokeFamily(session.familyId);
      throw new AppError(401, "unauthorized", "Unauthorized");
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      await revokeSession(session.id);
      throw new AppError(401, "unauthorized", "Unauthorized");
    }
    const user = await findUserById(session.userId);
    if (!user) throw new AppError(401, "unauthorized", "Unauthorized");
    await revokeSession(session.id);
    return this.issueTokens(user, session.familyId, tokenHash);
  }

  async logout(token: string): Promise<void> {
    if (!token) return;
    const session = await findSessionByTokenHash(hashToken(token));
    if (session) await revokeSession(session.id);
  }

  async changePassword(
    userId: string,
    input: { current_password: string; new_password: string },
  ): Promise<void> {
    const user = await findUserById(userId);
    if (!user || !(await verifyPassword(input.current_password, user.passwordHash))) {
      throw new AppError(401, "unauthorized", "Invalid credentials");
    }
    await updatePasswordHash(userId, await hashPassword(input.new_password));
  }

  async updateProfile(userId: string, patch: { name?: string }): Promise<PublicUser> {
    const user = await findUserById(userId);
    if (!user) throw new AppError(401, "unauthorized", "Unauthorized");
    const updated = await updateUser(userId, {
      ...patch,
      updated_by: user.user_name,
    });
    return this.toPublicUser(updated ?? user);
  }
}

export default new IdentityController();
