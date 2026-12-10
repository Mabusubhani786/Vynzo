import type { MemberAuthToken as StoredSession, Prisma } from "@prisma/client";
import { getPrisma } from "@/infrastructure/db/prisma.ts";
import type {
  CreateSessionInput,
  SessionRecord,
} from "@/schemas/types/member_auth_token.types.ts";

class MemberAuthTokenController {
  private toSessionRecord(doc: StoredSession): SessionRecord {
    return {
      id: doc.id,
      memberId: doc.member_id,
      tokenHash: doc.token_hash,
      expireDate: doc.expire_date ?? undefined,
      limit: doc.limit,
      rotatedFrom: doc.rotated_from ?? null,
      familyId: doc.family_id,
      expiresAt: doc.expires_at,
      revokedAt: doc.revoked_at ?? null,
    };
  }

  createSession = async (input: CreateSessionInput, tx?: Prisma.TransactionClient): Promise<void> => {
    await (tx ?? getPrisma()).memberAuthToken.create({
      data: {
        member_id: input.memberId,
        token_hash: input.tokenHash,
        ...(input.expireDate !== undefined && { expire_date: input.expireDate }),
        ...(input.limit !== undefined && { limit: input.limit }),
        rotated_from: input.rotatedFrom,
        family_id: input.familyId,
        expires_at: input.expiresAt,
      },
      select: { id: true },
    });
  };

  findSessionByTokenHash = async (tokenHash: string): Promise<SessionRecord | null> => {
    const doc = await getPrisma().memberAuthToken.findUnique({ where: { token_hash: tokenHash } });
    return doc ? this.toSessionRecord(doc) : null;
  };

  revokeSession = async (id: string, tx?: Prisma.TransactionClient): Promise<boolean> => {
    if (!/^[0-9a-f]{24}$/i.test(id)) return false;
    const { count } = await (tx ?? getPrisma()).memberAuthToken.updateMany({
      where: { id, revoked_at: { isSet: false } },
      data: { revoked_at: new Date() },
    });
    return count === 1;
  };

  revokeFamily = async (familyId: string): Promise<void> => {
    await getPrisma().memberAuthToken.updateMany({
      where: { family_id: familyId, revoked_at: { isSet: false } },
      data: { revoked_at: new Date() },
    });
  };
}

export default new MemberAuthTokenController();
