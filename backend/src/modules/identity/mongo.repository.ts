import mongoose from "mongoose";
import { hashToken } from "../../shared/auth/token.ts";
import User from "./user.model.ts";
import UserAuthToken from "./session.model.ts";
import type { IdentityRepository, SessionRecord, UserRecord } from "./types.ts";

interface RawUser {
  _id: mongoose.Types.ObjectId;
  name?: string;
  email?: string;
  password: string;
  created_date?: Date;
}

interface RawSession {
  _id: mongoose.Types.ObjectId;
  user_id: mongoose.Types.ObjectId;
  token_hash: string;
  rotated_from?: string | null;
  family_id: string;
  expires_at: Date;
  revoked_at?: Date;
}

const toUserRecord = (doc: RawUser): UserRecord => ({
  id: String(doc._id),
  name: doc.name ?? "",
  email: doc.email ?? "",
  passwordHash: doc.password,
  createdAt: (doc.created_date ?? new Date()).toISOString(),
});

const toSessionRecord = (doc: RawSession): SessionRecord => ({
  id: String(doc._id),
  userId: String(doc.user_id),
  tokenHash: doc.token_hash,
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
    const doc = await User.create({
      name: input.name,
      email: input.email,
      user_name: input.email,
      password: input.passwordHash,
    });
    return toUserRecord(doc.toObject() as unknown as RawUser);
  },
  updateUser: async (id, patch) => {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await User.findByIdAndUpdate(
      id,
      { $set: { name: patch.name } },
      { new: true, runValidators: true },
    )
      .select("+password")
      .lean()
      .exec();
    return doc ? toUserRecord(doc as unknown as RawUser) : null;
  },
  createSession: async (input) => {
    await UserAuthToken.create({
      user_id: new mongoose.Types.ObjectId(input.userId),
      token_hash: input.tokenHash,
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
