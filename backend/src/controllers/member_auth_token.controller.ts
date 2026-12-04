import mongoose from "mongoose";
import RestController from "@/helper/rest.controller.ts";
import { MemberAuthToken } from "@/schemas/collections/member_auth_token.schema.ts";
import type {
  CreateSessionInput,
  IMemberAuthToken,
  SessionRecord,
} from "@/schemas/types/member_auth_token.types.ts";

interface RawSession {
  _id: mongoose.Types.ObjectId;
  member_id: mongoose.Types.ObjectId;
  token_hash: string;
  expire_date?: Date;
  limit?: number;
  rotated_from?: string | null;
  family_id: string;
  expires_at: Date;
  revoked_at?: Date;
}

class MemberAuthTokenController extends RestController<IMemberAuthToken> {
  protected override readonly model = MemberAuthToken;

  constructor() {
    super({
      tableName: "member_auth_token",
      schema: "member_auth_token",
      lookupID: "token_hash",
    });
  }

  private toSessionRecord(doc: RawSession): SessionRecord {
    return {
      id: String(doc._id),
      memberId: String(doc.member_id),
      tokenHash: doc.token_hash,
      expireDate: doc.expire_date,
      limit: doc.limit,
      rotatedFrom: doc.rotated_from ?? null,
      familyId: doc.family_id,
      expiresAt: doc.expires_at,
      revokedAt: doc.revoked_at ?? null,
    };
  }

  createSession = async (input: CreateSessionInput, session?: mongoose.ClientSession): Promise<void> => {
    await new MemberAuthToken({
      member_id: new mongoose.Types.ObjectId(input.memberId),
      token_hash: input.tokenHash,
      expire_date: input.expireDate,
      limit: input.limit,
      rotated_from: input.rotatedFrom,
      family_id: input.familyId,
      expires_at: input.expiresAt,
    }).save(session ? { session } : {});
  };

  findSessionByTokenHash = async (tokenHash: string): Promise<SessionRecord | null> => {
    const doc = await MemberAuthToken.findOne({ token_hash: tokenHash })
      .select("member_id token_hash expire_date limit rotated_from family_id expires_at revoked_at").lean().exec();
    return doc ? this.toSessionRecord(doc as unknown as RawSession) : null;
  };

  revokeSession = async (id: string, session?: mongoose.ClientSession): Promise<boolean> => {
    if (!mongoose.Types.ObjectId.isValid(id)) return false;
    const result = await MemberAuthToken.updateOne(
      { _id: new mongoose.Types.ObjectId(id), revoked_at: { $exists: false } },
      { $set: { revoked_at: new Date() } },
      session ? { session } : {},
    ).exec();
    return result.modifiedCount === 1;
  };

  revokeFamily = async (familyId: string): Promise<void> => {
    await MemberAuthToken.updateMany(
      { family_id: familyId, revoked_at: { $exists: false } },
      { $set: { revoked_at: new Date() } },
    ).exec();
  };
}

export default new MemberAuthTokenController();
