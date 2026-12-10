import { z } from "zod";
import { countDocuments } from "./mongo-commands.ts";
import { getPrisma } from "./prisma.ts";

export async function cleanLegacySessionFields(apply = false) {
  const prisma = getPrisma();
  const collection = "member_auth_token";
  const access = { access_token: { $exists: true } };
  const refresh = { refresh_token: { $exists: true } };
  const rawFields = { $or: [access, refresh] };
  const [accessTokens, refreshTokens, withoutHash] = await Promise.all([
    countDocuments(prisma, collection, access),
    countDocuments(prisma, collection, refresh),
    countDocuments(prisma, collection, { ...rawFields, $nor: [{ token_hash: { $type: "string", $ne: "" } }] }),
  ]);
  let changed = 0;
  if (apply && accessTokens + refreshTokens > 0) {
    const result = await prisma.$runCommandRaw({
      update: collection,
      updates: [{ q: rawFields, u: { $unset: { access_token: "", refresh_token: "" } }, multi: true }],
    });
    changed = z.object({ nModified: z.number().int().nonnegative(), writeErrors: z.array(z.unknown()).max(0).optional() })
      .parse(result).nModified;
  }
  return { accessTokens, refreshTokens, withoutHash, changed };
}
