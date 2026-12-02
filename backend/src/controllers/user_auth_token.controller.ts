import mongoose from "mongoose";
import RestController from "@/helper/rest.controller.ts";
import { UserAuthToken } from "@/schemas/collections/user_auth_token.schema.ts";
import type {
  CreateSessionInput,
  IUserAuthToken,
  SessionRecord,
} from "@/schemas/types/user_auth_token.types.ts";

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

class UserAuthTokenController extends RestController<IUserAuthToken> {
  protected override readonly model = UserAuthToken;

  constructor() {
    super({
      tableName: "user_auth_token",
      schema: "user_auth_token",
      lookupID: "token_hash",
    });
  }

  private toSessionRecord(doc: RawSession): SessionRecord {
    return {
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
    };
  }

  createSession = async (input: CreateSessionInput, session?: mongoose.ClientSession): Promise<void> => {
    await new UserAuthToken({
      user_id: new mongoose.Types.ObjectId(input.userId),
      token_hash: input.tokenHash,
      expire_date: input.expireDate,
      limit: input.limit,
      rotated_from: input.rotatedFrom,
      family_id: input.familyId,
      expires_at: input.expiresAt,
    }).save(session ? { session } : {});
  };

  findSessionByTokenHash = async (tokenHash: string): Promise<SessionRecord | null> => {
    const doc = await UserAuthToken.findOne({ token_hash: tokenHash }).lean().exec();
    return doc ? this.toSessionRecord(doc as unknown as RawSession) : null;
  };

  revokeSession = async (id: string, session?: mongoose.ClientSession): Promise<boolean> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return false;
    const result = await UserAuthToken.updateOne(
      { _id: new mongoose.Types.ObjectId(id), revoked_at: { $exists: false } },
      { $set: { revoked_at: new Date() } },
      session ? { session } : {},
    ).exec();
    return result.modifiedCount === 1;
  };

  revokeFamily = async (familyId: string): Promise<void> => {
    await UserAuthToken.updateMany(
      { family_id: familyId, revoked_at: { $exists: false } },
      { $set: { revoked_at: new Date() } },
    ).exec();
  };
}

export default new UserAuthTokenController();
