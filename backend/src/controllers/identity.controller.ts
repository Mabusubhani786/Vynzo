import { randomUUID } from "node:crypto";
import type { Member as StoredMember, Prisma } from "@prisma/client";
import { getPrisma, isPrismaError, prismaTransaction } from "@/infrastructure/db/prisma.ts";
import mongoose from "mongoose";
import { getEnv } from "@/config/env.ts";
import {
  hashPassword,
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

export interface Member {
  id: string;
  name: string;
}

class IdentityController {
  private toMemberRecord(doc: StoredMember): MemberRecord {
    return {
      id: doc.id,
      member_id: doc.member_id,
      workspace_id: doc.workspace_id ?? "",
      role_code: doc.role_code ?? "",
      role_id: doc.role_id ?? "",
      role_name: doc.role_name ?? "",
      app_name: doc.app_name ?? "vynzo",
      name: doc.name ?? "",
      email: doc.email ?? "",
      first_name: doc.first_name ?? undefined,
      middle_name: doc.middle_name ?? undefined,
      last_name: doc.last_name ?? undefined,
      member_name: doc.member_name ?? undefined,
      avatar: doc.avatar ?? undefined,
      is_active: doc.is_active ?? true,
      created_date: doc.created_date?.toISOString(),
      updated_date: doc.updated_date?.toISOString(),
      created_by: doc.created_by ?? undefined,
      updated_by: doc.updated_by ?? undefined,
      passwordHash: doc.password,
      createdAt: (doc.created_date ?? new Date()).toISOString(),
    };
  }

  findMemberByEmail = async (email: string): Promise<MemberRecord | null> => {
    const doc = await getPrisma().member.findFirst({ where: { email: email.trim().toLowerCase() } });
    return doc ? this.toMemberRecord(doc) : null;
  };

  findMemberById = async (id: string): Promise<MemberRecord | null> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await getPrisma().member.findUnique({ where: { id } });
    return doc ? this.toMemberRecord(doc) : null;
  };

  updateMember = async (
    id: string,
    patch: { name?: string; updated_by?: string | undefined },
  ): Promise<MemberRecord | null> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    try {
      const doc = await getPrisma().member.update({
        where: { id },
        data: {
          ...(patch.name !== undefined && { name: patch.name.trim() }),
          ...(patch.updated_by !== undefined && { updated_by: patch.updated_by.trim() }),
        },
      });
      return this.toMemberRecord(doc);
    } catch (error) {
      if (isPrismaError(error, "P2025")) return null;
      throw error;
    }
  };

  updatePasswordHash = async (id: string, passwordHash: string): Promise<void> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return;
    await getPrisma().member.updateMany({ where: { id }, data: { password: passwordHash } });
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
    databaseSession?: Prisma.TransactionClient,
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
    const name = input.name.trim();
    const workspaceName = `${name}'s Workspace`;
    const membership = { workspace_id: workspaceId, member_id: memberId, role_code: "OWNER" };
    try {
      const member = await prismaTransaction(async (tx) => {
        const created = await tx.member.create({
          data: { name, email, member_name: email, password: passwordHash, member_id: memberId, workspace_id: workspaceId },
        });
        await tx.workspace.create({
          data: {
            workspace_id: workspaceId, name: workspaceName, owner_member_id: memberId, total_members: 1,
          },
        });
        await tx.workspaceMembership.create({ data: membership });
        await tx.workspaceMember.create({
          data: { ...membership, member_name: name, workspace_name: workspaceName },
        });
        return this.toMemberRecord(created);
      });
      return this.issueTokens(member);
    } catch (error) {
      if (isPrismaError(error, "P2002") && await this.findMemberByEmail(email)) {
        throw new AppError(409, "conflict", "Account already exists");
      }
      throw error;
    }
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
    const result = await prismaTransaction(async (tx) => {
      if (!await memberAuthTokenController.revokeSession(session.id, tx)) return undefined;
      return this.issueTokens(member, session.familyId, tokenHash, tx);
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
