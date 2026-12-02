import { randomUUID } from "node:crypto";
import type { FastifyRequest } from "fastify";
import mongoose from "mongoose";
import RestController from "@/helper/rest.controller.ts";
import { deriveRoleFields } from "@/helper/role_reference.helper.ts";
import { getEnv } from "@/config/env.ts";
import {
  hashPassword,
  isPasswordHashed,
  verifyPassword,
} from "@/shared/auth/password.ts";
import { createRefreshToken, generateAccessToken, hashToken } from "@/shared/auth/token.ts";
import { AppError } from "@/shared/errors/index.ts";
import { User } from "@/schemas/collections/user.schema.ts";
import type {
  IssuedAuth,
  PublicUser,
  UserRecord,
} from "@/schemas/types/user.types.ts";
import roleController from "./role.controller.ts";
import userAuthTokenController from "./user_auth_token.controller.ts";
import workspaceController from "./workspace.controller.ts";
import workspaceMembershipController from "./workspace_membership.controller.ts";

const DEFAULT_ROLE_CODE = "EMPLOYEE";

interface RawUser {
  _id: mongoose.Types.ObjectId;
  user_id: string;
  workspace_id: string;
  role_code?: string;
  role_id?: string;
  role_name?: string;
  app_name?: string;
  name?: string;
  email?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  user_name?: string;
  avatar?: string;
  is_active?: boolean;
  password: string;
  created_date?: Date;
  updated_date?: Date;
  created_by?: string;
  updated_by?: string;
}

export interface Member {
  id: string;
  name: string;
}

class IdentityController extends RestController<UserRecord, Partial<UserRecord>> {
  protected override readonly model = User;

  constructor() {
    super({
      tableName: "user",
      schema: "user",
      lookupID: "_id",
    });
  }

  private toUserRecord(doc: RawUser): UserRecord {
    return {
      id: String(doc._id),
      user_id: doc.user_id,
      workspace_id: doc.workspace_id,
      role_code: doc.role_code ?? DEFAULT_ROLE_CODE,
      role_id: doc.role_id ?? "",
      role_name: doc.role_name ?? (doc.role_code ?? DEFAULT_ROLE_CODE),
      app_name: doc.app_name ?? "vynzo",
      name: doc.name ?? "",
      email: doc.email ?? "",
      first_name: doc.first_name,
      middle_name: doc.middle_name,
      last_name: doc.last_name,
      user_name: doc.user_name,
      avatar: doc.avatar,
      is_active: doc.is_active ?? true,
      created_date: doc.created_date?.toISOString(),
      updated_date: doc.updated_date?.toISOString(),
      created_by: doc.created_by,
      updated_by: doc.updated_by,
      passwordHash: doc.password,
      createdAt: (doc.created_date ?? new Date()).toISOString(),
    };
  }

  private stripPassword<T>(value: T): T {
    if (value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map((item) => this.stripPassword(item)) as T;
    const record = value as Record<string, unknown>;
    if (typeof record.toObject === "function") {
      return this.stripPassword(record.toObject()) as T;
    }
    if (!Object.prototype.hasOwnProperty.call(record, "password")) return value;
    const copy = { ...record };
    delete copy.password;
    return copy as T;
  }

  protected override async preSave(
    payload: UserRecord | Partial<UserRecord>,
    _request: FastifyRequest,
    _operation: "create" | "update",
  ): Promise<UserRecord | Partial<UserRecord>> {
    const password = (payload as { password?: unknown }).password;
    if (typeof password !== "string" || isPasswordHashed(password)) return payload;
    return { ...payload, password: await hashPassword(password) } as unknown as UserRecord | Partial<UserRecord>;
  }

  protected override async postSave(
    response: unknown,
    request: FastifyRequest,
    operation: "create" | "update",
  ): Promise<unknown> {
    return this.stripPassword(await super.postSave(response, request, operation));
  }

  findUserByEmail = async (email: string): Promise<UserRecord | null> => {
    const doc = await User.findOne({ email }).select("+password").lean().exec();
    return doc ? this.toUserRecord(doc as unknown as RawUser) : null;
  };

  findUserById = async (id: string): Promise<UserRecord | null> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await User.findById(id).select("+password").lean().exec();
    return doc ? this.toUserRecord(doc as unknown as RawUser) : null;
  };

  createUser = async (input: {
    name: string;
    email: string;
    passwordHash: string;
    user_id: string;
    workspace_id: string;
  }, session?: mongoose.ClientSession): Promise<UserRecord> => {
    const role = await roleController.resolveRole(undefined, [DEFAULT_ROLE_CODE]);
    const derived = await deriveRoleFields(
      {
        name: input.name,
        email: input.email,
        user_name: input.email,
        password: input.passwordHash,
        user_id: input.user_id,
        workspace_id: input.workspace_id,
      },
      role.role_id,
    );
    const doc = await new User(derived).save(session ? { session } : {});
    return this.toUserRecord(doc.toObject() as unknown as RawUser);
  };

  updateUser = async (
    id: string,
    patch: { name?: string; updated_by?: string | undefined },
  ): Promise<UserRecord | null> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await User.findByIdAndUpdate(
      id,
      { $set: { ...(patch.name !== undefined ? { name: patch.name } : {}), ...(patch.updated_by !== undefined ? { updated_by: patch.updated_by } : {}) } },
      { new: true, runValidators: true },
    )
      .select("+password")
      .lean()
      .exec();
    return doc ? this.toUserRecord(doc as unknown as RawUser) : null;
  };

  updatePasswordHash = async (id: string, passwordHash: string): Promise<void> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return;
    await User.updateOne({ _id: id }, { $set: { password: passwordHash } }).exec();
  };

  canonicalUserId = async (
    id: string,
    session: mongoose.ClientSession | undefined,
  ): Promise<string> => {
    const conditions: Array<Record<string, unknown>> = [{ user_id: id }];
    if (mongoose.Types.ObjectId.isValid(id)) conditions.push({ _id: id });
    let query = User.findOne({ $or: conditions }).select("user_id").lean();
    if (session) query = query.session(session);
    const doc = await query.exec();
    return doc ? String(doc.user_id) : id;
  };

  /** Maps both canonical user_id and Mongo _id to { id: canonical user_id, name }. */
  resolveMembers = async (
    ids: string[],
    session: mongoose.ClientSession | undefined,
  ): Promise<Map<string, Member>> => {
    const unique = [...new Set(ids)].filter(Boolean);
    if (unique.length === 0) return new Map();
    const objectIds = unique.filter((id) => mongoose.Types.ObjectId.isValid(id));
    const conditions: Array<Record<string, unknown>> = [{ user_id: { $in: unique } }];
    if (objectIds.length > 0) conditions.push({ _id: { $in: objectIds } });
    let query = User.find({ $or: conditions }).select("user_id name user_name email").lean();
    if (session) query = query.session(session);
    const docs = await query.exec();
    const result = new Map<string, Member>();
    for (const doc of docs) {
      const member: Member = {
        id: String(doc.user_id),
        name: String(doc.name ?? doc.user_name ?? doc.email ?? "Unknown"),
      };
      result.set(String(doc.user_id), member);
      result.set(String(doc._id), member);
    }
    for (const id of unique) if (!result.has(id)) result.set(id, { id, name: "Unknown" });
    return result;
  };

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
    databaseSession?: mongoose.ClientSession,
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
    await userAuthTokenController.createSession({
      userId: user.id,
      tokenHash: hashToken(refresh.token),
      expireDate: refresh.expiresAt,
      limit: getEnv().RATE_LIMIT_MAX,
      rotatedFrom,
      familyId,
      expiresAt: refresh.expiresAt,
    }, databaseSession);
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
    if (await this.findUserByEmail(email)) {
      throw new AppError(409, "conflict", "Account already exists");
    }
    const userId = randomUUID();
    const workspaceId = randomUUID();
    const passwordHash = await hashPassword(input.password);
    let user: UserRecord | undefined;
    await mongoose.connection.transaction(async (session) => {
      user = await this.createUser({
        name: input.name.trim(),
        email,
        passwordHash,
        user_id: userId,
        workspace_id: workspaceId,
      }, session);
      await workspaceController.insertWorkspace({
        app_name: "vynzo",
        workspace_id: workspaceId,
        name: `${input.name.trim()}'s Workspace`,
        owner_user_id: userId,
      }, session);
      await workspaceMembershipController.addMembershipInSession(session, {
        workspace_id: workspaceId,
        user_id: userId,
        role_code: "OWNER",
      });
    });
    if (!user) throw new AppError(500, "internal_error", "Account creation failed");
    return this.issueTokens(user);
  }

  async login(input: { email: string; password: string }): Promise<IssuedAuth> {
    const user = await this.findUserByEmail(input.email.trim().toLowerCase());
    if (!user?.is_active || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new AppError(401, "unauthorized", "Invalid credentials");
    }
    return this.issueTokens(user);
  }

  async refresh(token: string): Promise<IssuedAuth> {
    const tokenHash = hashToken(token);
    const session = await userAuthTokenController.findSessionByTokenHash(tokenHash);
    if (!session) throw new AppError(401, "unauthorized", "Unauthorized");
    if (session.revokedAt) {
      // A revoked token being replayed may mean it was stolen.
      await userAuthTokenController.revokeFamily(session.familyId);
      throw new AppError(401, "unauthorized", "Unauthorized");
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      await userAuthTokenController.revokeSession(session.id);
      throw new AppError(401, "unauthorized", "Unauthorized");
    }
    const user = await this.findUserById(session.userId);
    if (!user?.is_active) throw new AppError(401, "unauthorized", "Unauthorized");
    let result: IssuedAuth | undefined;
    await mongoose.connection.transaction(async (databaseSession) => {
      result = undefined;
      if (await userAuthTokenController.revokeSession(session.id, databaseSession)) {
        result = await this.issueTokens(user, session.familyId, tokenHash, databaseSession);
      }
    });
    if (!result) {
      await userAuthTokenController.revokeFamily(session.familyId);
      throw new AppError(401, "unauthorized", "Unauthorized");
    }
    return result;
  }

  async logout(token: string): Promise<void> {
    if (!token) return;
    const session = await userAuthTokenController.findSessionByTokenHash(hashToken(token));
    if (session) await userAuthTokenController.revokeFamily(session.familyId);
  }

  async changePassword(
    userId: string,
    input: { current_password: string; new_password: string },
  ): Promise<void> {
    const user = await this.findUserById(userId);
    if (!user || !(await verifyPassword(input.current_password, user.passwordHash))) {
      throw new AppError(401, "unauthorized", "Invalid credentials");
    }
    await this.updatePasswordHash(userId, await hashPassword(input.new_password));
  }

  async updateProfile(userId: string, patch: { name?: string }): Promise<PublicUser> {
    const user = await this.findUserById(userId);
    if (!user) throw new AppError(401, "unauthorized", "Unauthorized");
    const updated = await this.updateUser(userId, {
      ...patch,
      updated_by: user.user_name,
    });
    return this.toPublicUser(updated ?? user);
  }
}

export default new IdentityController();
