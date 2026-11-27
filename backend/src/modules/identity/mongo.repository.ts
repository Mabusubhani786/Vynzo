import mongoose from "mongoose";
import { deriveRoleFields } from "../../helper/role-reference.helper.ts";
import { hashToken } from "../../shared/auth/token.ts";
import User from "./user.model.ts";
import Role from "./role.model.ts";
import UserAuthToken from "./session.model.ts";
import Workspace from "./workspace.model.ts";
import type { IdentityRepository, SessionRecord, UserRecord } from "./types.ts";

interface RawUser {
  _id: mongoose.Types.ObjectId;
  user_id: string;
  workspace_id: string;
  role_codes?: string[];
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

interface RawSession {
  _id: mongoose.Types.ObjectId;
  user_id: mongoose.Types.ObjectId;
  token_hash: string;
  access_token?: string;
  refresh_token?: string;
  expire_date?: Date;
  limit?: number;
  rotated_from?: string | null;
  family_id: string;
  expires_at: Date;
  revoked_at?: Date;
}

const DEFAULT_ROLE_CODE = "EMPLOYEE";

interface RoleRef {
  _id: mongoose.Types.ObjectId;
  code: string;
  name: string;
}

export const resolveRole = async (
  roleId: string | undefined,
  roleCodes: string[] | undefined,
): Promise<{ role_id: string; role_name: string }> => {
  const code = roleCodes?.[0] ?? DEFAULT_ROLE_CODE;
  const byCode = (await Role.findOne({ app_name: "vynzo", code }).lean().exec()) as
    | RoleRef
    | null;
  if (byCode) return { role_id: String(byCode._id), role_name: byCode.name };
  if (roleId && mongoose.Types.ObjectId.isValid(roleId)) {
    const byId = (await Role.findById(roleId).select("code name").lean().exec()) as
      | RoleRef
      | null;
    if (byId) return { role_id: String(byId._id), role_name: byId.name };
  }
  return { role_id: "", role_name: code };
};

const toUserRecord = (doc: RawUser): UserRecord => ({
  id: String(doc._id),
  user_id: doc.user_id,
  workspace_id: doc.workspace_id,
  role_codes: doc.role_codes ?? [DEFAULT_ROLE_CODE],
  role_id: doc.role_id ?? "",
  role_name: doc.role_name ?? (doc.role_codes?.[0] ?? DEFAULT_ROLE_CODE),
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
});

const toSessionRecord = (doc: RawSession): SessionRecord => ({
  id: String(doc._id),
  userId: String(doc.user_id),
  tokenHash: doc.token_hash,
  accessToken: doc.access_token,
  refreshToken: doc.refresh_token,
  expireDate: doc.expire_date,
  limit: doc.limit,
  rotatedFrom: doc.rotated_from ?? null,
  familyId: doc.family_id,
  expiresAt: doc.expires_at,
  revokedAt: doc.revoked_at ?? null,
});

export const mongoIdentityRepository: IdentityRepository = {
  findUserByEmail: async (email) => {
    const doc = await User.findOne({ email }).select("+password").lean().exec();
    return doc ? toUserRecord(doc as unknown as RawUser) : null;
  },
  findUserById: async (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await User.findById(id).select("+password").lean().exec();
    return doc ? toUserRecord(doc as unknown as RawUser) : null;
  },
  createUser: async (input) => {
    const roleCodes = [DEFAULT_ROLE_CODE];
    const role = await resolveRole(undefined, roleCodes);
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
    const doc = await User.create(derived);
    return toUserRecord(doc.toObject() as unknown as RawUser);
  },
  createWorkspace: async (input) => {
    await Workspace.create(input);
  },
  updateUser: async (id, patch) => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await User.findByIdAndUpdate(
      id,
      { $set: { ...(patch.name !== undefined ? { name: patch.name } : {}), ...(patch.updated_by !== undefined ? { updated_by: patch.updated_by } : {}) } },
      { new: true, runValidators: true },
    )
      .select("+password")
      .lean()
      .exec();
    return doc ? toUserRecord(doc as unknown as RawUser) : null;
  },
  updatePasswordHash: async (id, passwordHash) => {
    if (!mongoose.Types.ObjectId.isValid(id)) return;
    await User.updateOne({ _id: id }, { $set: { password: passwordHash } }).exec();
  },
  createSession: async (input) => {
    await UserAuthToken.create({
      user_id: new mongoose.Types.ObjectId(input.userId),
      token_hash: input.tokenHash,
      access_token: input.accessToken,
      refresh_token: input.refreshToken,
      expire_date: input.expireDate,
      limit: input.limit,
      rotated_from: input.rotatedFrom,
      family_id: input.familyId,
      expires_at: input.expiresAt,
    });
  },
  findSessionByTokenHash: async (tokenHash) => {
    const doc = await UserAuthToken.findOne({ token_hash: tokenHash }).lean().exec();
    return doc ? toSessionRecord(doc as unknown as RawSession) : null;
  },
  revokeSession: async (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) return;
    await UserAuthToken.updateOne(
      { _id: new mongoose.Types.ObjectId(id), revoked_at: { $exists: false } },
      { $set: { revoked_at: new Date() } },
    ).exec();
  },
  revokeFamily: async (familyId) => {
    await UserAuthToken.updateMany(
      { family_id: familyId, revoked_at: { $exists: false } },
      { $set: { revoked_at: new Date() } },
    ).exec();
  },
};

export { hashToken };
