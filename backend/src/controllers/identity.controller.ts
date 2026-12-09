import { randomUUID } from "node:crypto";
import type { FastifyRequest } from "fastify";
import mongoose from "mongoose";
import RestController from "@/helper/rest.controller.ts";
import { getEnv } from "@/config/env.ts";
import {
  hashPassword,
  isPasswordHashed,
  verifyPassword,
} from "@/shared/auth/password.ts";
import { createRefreshToken, generateAccessToken, hashToken } from "@/shared/auth/token.ts";
import { AppError } from "@/shared/errors/index.ts";
import { Member } from "@/schemas/collections/member.schema.ts";
import type {
  IssuedAuth,
  PublicMember,
  MemberRecord,
} from "@/schemas/types/member.types.ts";
import memberAuthTokenController from "./member_auth_token.controller.ts";
import workspaceController from "./workspace.controller.ts";
import workspaceMembershipController from "./workspace_membership.controller.ts";


interface RawMember {
  _id: mongoose.Types.ObjectId;
  member_id: string;
  workspace_id?: string | null;
  role_code?: string;
  role_id?: string;
  role_name?: string;
  app_name?: string;
  name?: string;
  email?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  member_name?: string;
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

class IdentityController extends RestController<MemberRecord, Partial<MemberRecord>> {
  protected override readonly model = Member;

  constructor() {
    super({
      tableName: "member",
      schema: "member",
      lookupID: "_id",
    });
  }

  private toMemberRecord(doc: RawMember): MemberRecord {
    return {
      id: String(doc._id),
      member_id: doc.member_id,
      workspace_id: doc.workspace_id ?? "",
      role_code: doc.role_code ?? "",
      role_id: doc.role_id ?? "",
      role_name: doc.role_name ?? "",
      app_name: doc.app_name ?? "vynzo",
      name: doc.name ?? "",
      email: doc.email ?? "",
      first_name: doc.first_name,
      middle_name: doc.middle_name,
      last_name: doc.last_name,
      member_name: doc.member_name,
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
    payload: MemberRecord | Partial<MemberRecord>,
    _request: FastifyRequest,
    _operation: "create" | "update",
  ): Promise<MemberRecord | Partial<MemberRecord>> {
    const password = (payload as { password?: unknown }).password;
    if (typeof password !== "string" || isPasswordHashed(password)) return payload;
    return { ...payload, password: await hashPassword(password) } as unknown as MemberRecord | Partial<MemberRecord>;
  }

  protected override async postSave(
    response: unknown,
    request: FastifyRequest,
    operation: "create" | "update",
  ): Promise<unknown> {
    return this.stripPassword(await super.postSave(response, request, operation));
  }

  findMemberByEmail = async (email: string): Promise<MemberRecord | null> => {
    const doc = await Member.findOne({ email }).select("+password").lean().exec();
    return doc ? this.toMemberRecord(doc as unknown as RawMember) : null;
  };

  findMemberById = async (id: string): Promise<MemberRecord | null> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Member.findById(id).select("+password").lean().exec();
    return doc ? this.toMemberRecord(doc as unknown as RawMember) : null;
  };

  createMember = async (input: {
    name: string;
    email: string;
    passwordHash: string;
    member_id: string;
    workspace_id: string;
  }, session?: mongoose.ClientSession): Promise<MemberRecord> => {
    const doc = await new Member({
      name: input.name,
      email: input.email,
      member_name: input.email,
      password: input.passwordHash,
      member_id: input.member_id,
      workspace_id: input.workspace_id,
    }).save(session ? { session } : {});
    return this.toMemberRecord(doc.toObject() as unknown as RawMember);
  };

  updateMember = async (
    id: string,
    patch: { name?: string; updated_by?: string | undefined },
  ): Promise<MemberRecord | null> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Member.findByIdAndUpdate(
      id,
      { $set: { ...(patch.name !== undefined ? { name: patch.name } : {}), ...(patch.updated_by !== undefined ? { updated_by: patch.updated_by } : {}) } },
      { returnDocument: "after", runValidators: true },
    )
      .select("+password")
      .lean()
      .exec();
    return doc ? this.toMemberRecord(doc as unknown as RawMember) : null;
  };

  updatePasswordHash = async (id: string, passwordHash: string): Promise<void> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return;
    await Member.updateOne({ _id: id }, { $set: { password: passwordHash } }).exec();
  };

  canonicalMemberId = async (
    id: string,
    session: mongoose.ClientSession | undefined,
  ): Promise<string> => {
    const conditions: Array<Record<string, unknown>> = [{ member_id: id }];
    if (mongoose.Types.ObjectId.isValid(id)) conditions.push({ _id: id });
    let query = Member.findOne({ $or: conditions }).select("member_id").lean();
    if (session) query = query.session(session);
    const doc = await query.exec();
    return doc ? String(doc.member_id) : id;
  };

  /** Maps both canonical member_id and Mongo _id to { id: canonical member_id, name }. */
  resolveMembers = async (
    ids: string[],
    session: mongoose.ClientSession | undefined,
  ): Promise<Map<string, Member>> => {
    const unique = [...new Set(ids)].filter(Boolean);
    if (unique.length === 0) return new Map();
    const objectIds = unique.filter((id) => mongoose.Types.ObjectId.isValid(id));
    const conditions: Array<Record<string, unknown>> = [{ member_id: { $in: unique } }];
    if (objectIds.length > 0) conditions.push({ _id: { $in: objectIds } });
    let query = Member.find({ $or: conditions }).select("member_id name member_name email").lean();
    if (session) query = query.session(session);
    const docs = await query.exec();
    const result = new Map<string, Member>();
    for (const doc of docs) {
      const member: Member = {
        id: String(doc.member_id),
        name: String(doc.name ?? doc.member_name ?? doc.email ?? "Unknown"),
      };
      result.set(String(doc.member_id), member);
      result.set(String(doc._id), member);
    }
    for (const id of unique) if (!result.has(id)) result.set(id, { id, name: "Unknown" });
    return result;
  };

  async toPublicMember(member: Omit<PublicMember, "workspace_name">): Promise<PublicMember> {
    const workspace = member.workspace_id
      ? await workspaceController.getWorkspace(member, member.workspace_id).catch((error: unknown) => {
          if (error instanceof AppError && (error.statusCode === 403 || error.statusCode === 404)) return null;
          throw error;
        })
      : null;
    return {
      id: member.id,
      member_id: member.member_id,
      workspace_id: member.workspace_id,
      workspace_name: workspace?.name ?? "",
      role_code: member.role_code,
      role_id: member.role_id,
      role_name: member.role_name,
      app_name: member.app_name,
      name: member.name,
      email: member.email,
      first_name: member.first_name,
      middle_name: member.middle_name,
      last_name: member.last_name,
      member_name: member.member_name,
      avatar: member.avatar,
      is_active: member.is_active,
      created_date: member.created_date,
      updated_date: member.updated_date,
      created_by: member.created_by,
      updated_by: member.updated_by,
      createdAt: member.createdAt,
    };
  }

  private async issueTokens(
    member: MemberRecord,
    familyId: string = randomUUID(),
    rotatedFrom: string | null = null,
    databaseSession?: mongoose.ClientSession,
  ): Promise<IssuedAuth> {
    const publicMember = await this.toPublicMember(member);
    const access = generateAccessToken({
      sub: member.id,
      member_name: member.email,
      member_data: {
        member_id: member.member_id,
        role_code: member.role_code,
        role_id: member.role_id,
        role_name: member.role_name,
        name: member.name,
        email: member.email,
      },
    });
    const refresh = createRefreshToken();
    await memberAuthTokenController.createSession({
      memberId: member.id,
      tokenHash: hashToken(refresh.token),
      expireDate: refresh.expiresAt,
      limit: getEnv().RATE_LIMIT_MAX,
      rotatedFrom,
      familyId,
      expiresAt: refresh.expiresAt,
    }, databaseSession);
    return {
      member: publicMember,
      accessToken: access.token,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      maxAge: getEnv().JWT_REFRESH_EXPIRES_IN_SECONDS,
    };
  }

  /** Used by invitation activation to issue the same session shape as login. */
  issueAuthForMember(member: MemberRecord): Promise<IssuedAuth> {
    return this.issueTokens(member);
  }

  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<IssuedAuth> {
    const email = input.email.trim().toLowerCase();
    if (await this.findMemberByEmail(email)) {
      throw new AppError(409, "conflict", "Account already exists");
    }
    const memberId = randomUUID();
    const workspaceId = randomUUID();
    const passwordHash = await hashPassword(input.password);
    let member: MemberRecord | undefined;
    await mongoose.connection.transaction(async (session) => {
      member = await this.createMember({
        name: input.name.trim(),
        email,
        passwordHash,
        member_id: memberId,
        workspace_id: workspaceId,
      }, session);
      await workspaceController.insertWorkspace({
        app_name: "vynzo",
        workspace_id: workspaceId,
        name: `${input.name.trim()}'s Workspace`,
        owner_member_id: memberId,
      }, session);
      await workspaceMembershipController.addMembershipInSession(session, {
        workspace_id: workspaceId,
        member_id: memberId,
        role_code: "OWNER",
      });
    });
    if (!member) throw new AppError(500, "internal_error", "Account creation failed");
    return this.issueTokens(member);
  }

  async login(input: { email: string; password: string }): Promise<IssuedAuth> {
    const member = await this.findMemberByEmail(input.email.trim().toLowerCase());
    if (!member?.is_active || !(await verifyPassword(input.password, member.passwordHash))) {
      throw new AppError(401, "unauthorized", "Invalid credentials");
    }
    return this.issueTokens(member);
  }

  async refresh(token: string): Promise<IssuedAuth> {
    const tokenHash = hashToken(token);
    const session = await memberAuthTokenController.findSessionByTokenHash(tokenHash);
    if (!session) throw new AppError(401, "unauthorized", "Unauthorized");
    if (session.revokedAt) {
      // A revoked token being replayed may mean it was stolen.
      await memberAuthTokenController.revokeFamily(session.familyId);
      throw new AppError(401, "unauthorized", "Unauthorized");
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      await memberAuthTokenController.revokeSession(session.id);
      throw new AppError(401, "unauthorized", "Unauthorized");
    }
    const member = await this.findMemberById(session.memberId);
    if (!member?.is_active) throw new AppError(401, "unauthorized", "Unauthorized");
    let result: IssuedAuth | undefined;
    await mongoose.connection.transaction(async (databaseSession) => {
      result = undefined;
      if (await memberAuthTokenController.revokeSession(session.id, databaseSession)) {
        result = await this.issueTokens(member, session.familyId, tokenHash, databaseSession);
      }
    });
    if (!result) {
      await memberAuthTokenController.revokeFamily(session.familyId);
      throw new AppError(401, "unauthorized", "Unauthorized");
    }
    return result;
  }

  async logout(token: string): Promise<void> {
    if (!token) return;
    const session = await memberAuthTokenController.findSessionByTokenHash(hashToken(token));
    if (session) await memberAuthTokenController.revokeFamily(session.familyId);
  }

  async changePassword(
    memberId: string,
    input: { current_password: string; new_password: string },
  ): Promise<void> {
    const member = await this.findMemberById(memberId);
    if (!member || !(await verifyPassword(input.current_password, member.passwordHash))) {
      throw new AppError(401, "unauthorized", "Invalid credentials");
    }
    await this.updatePasswordHash(memberId, await hashPassword(input.new_password));
  }

  async updateProfile(memberId: string, patch: { name?: string }): Promise<PublicMember> {
    const member = await this.findMemberById(memberId);
    if (!member) throw new AppError(401, "unauthorized", "Unauthorized");
    const updated = await this.updateMember(memberId, {
      ...patch,
      updated_by: member.member_name,
    });
    return this.toPublicMember(updated ?? member);
  }
}

export default new IdentityController();
