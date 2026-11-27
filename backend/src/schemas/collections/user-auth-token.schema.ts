import mongoose, { type Model } from "mongoose";
import type {
  CreateSessionInput,
  IUserAuthToken,
  SessionRecord,
} from "@/schemas/types/user-auth-token.types.ts";
import { collectionOptions } from "./collection-options.ts";

export const userAuthTokenSchema = new mongoose.Schema<IUserAuthToken>(
  {
    app_name: { type: String, trim: true, default: "vynzo" },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "IdentityUser", required: true, index: true },
    token_hash: { type: String, required: true, unique: true },
    access_token: { type: String },
    refresh_token: { type: String },
    expire_date: { type: Date },
    limit: { type: Number, default: 10 },
    rotated_from: { type: String, default: null },
    family_id: { type: String, required: true, index: true },
    expires_at: { type: Date, required: true, index: true },
    revoked_at: { type: Date },
    device_info: { type: String, maxlength: 500 },
    ip_address: { type: String, maxlength: 45 },
  },
  { ...collectionOptions, collection: "user_auth_token" },
);

userAuthTokenSchema.index({ app_name: 1, user_id: 1 });

export const UserAuthToken: Model<IUserAuthToken> =
  (mongoose.models.UserAuthToken as Model<IUserAuthToken>) ||
  mongoose.model<IUserAuthToken>("UserAuthToken", userAuthTokenSchema);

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

export const createSession = async (input: CreateSessionInput): Promise<void> => {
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
};

export const findSessionByTokenHash = async (tokenHash: string): Promise<SessionRecord | null> => {
  const doc = await UserAuthToken.findOne({ token_hash: tokenHash }).lean().exec();
  return doc ? toSessionRecord(doc as unknown as RawSession) : null;
};

export const revokeSession = async (id: string): Promise<void> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return;
  await UserAuthToken.updateOne(
    { _id: new mongoose.Types.ObjectId(id), revoked_at: { $exists: false } },
    { $set: { revoked_at: new Date() } },
  ).exec();
};

export const revokeFamily = async (familyId: string): Promise<void> => {
  await UserAuthToken.updateMany(
    { family_id: familyId, revoked_at: { $exists: false } },
    { $set: { revoked_at: new Date() } },
  ).exec();
};
