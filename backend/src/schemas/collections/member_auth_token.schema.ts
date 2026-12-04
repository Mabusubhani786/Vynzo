import mongoose, { type Model } from "mongoose";
import type { IMemberAuthToken } from "@/schemas/types/member_auth_token.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const memberAuthTokenSchema = new mongoose.Schema<IMemberAuthToken>(
  {
    app_name: { type: String, trim: true, default: "vynzo" },
    member_id: { type: mongoose.Schema.Types.ObjectId, ref: "IdentityMember", required: true, index: true },
    token_hash: { type: String, required: true, unique: true },
    expire_date: { type: Date },
    limit: { type: Number, default: 10 },
    rotated_from: { type: String, default: null },
    family_id: { type: String, required: true, index: true },
    expires_at: { type: Date, required: true, index: true },
    revoked_at: { type: Date },
    device_info: { type: String, maxlength: 500 },
    ip_address: { type: String, maxlength: 45 },
  },
  { ...collectionOptions, collection: "member_auth_token" },
);

memberAuthTokenSchema.index({ app_name: 1, member_id: 1 });

export const MemberAuthToken: Model<IMemberAuthToken> =
  (mongoose.models.MemberAuthToken as Model<IMemberAuthToken>) ||
  mongoose.model<IMemberAuthToken>("MemberAuthToken", memberAuthTokenSchema);
