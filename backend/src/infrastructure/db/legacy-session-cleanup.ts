import mongoose from "mongoose";

export async function cleanLegacySessionFields(apply = false) {
  const sessions = mongoose.connection.db?.collection("member_auth_token");
  if (!sessions) throw new Error("Database connection unavailable");
  const rawFields = { $or: [{ access_token: { $exists: true } }, { refresh_token: { $exists: true } }] };
  const [accessTokens, refreshTokens, withoutHash] = await Promise.all([
    sessions.countDocuments({ access_token: { $exists: true } }),
    sessions.countDocuments({ refresh_token: { $exists: true } }),
    sessions.countDocuments({ ...rawFields, $nor: [{ token_hash: { $type: "string", $ne: "" } }] }),
  ]);
  const result = apply
    ? await sessions.updateMany(rawFields, { $unset: { access_token: "", refresh_token: "" } })
    : undefined;
  return { accessTokens, refreshTokens, withoutHash, changed: result?.modifiedCount ?? 0 };
}
