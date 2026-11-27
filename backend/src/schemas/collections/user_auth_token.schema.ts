import mongoose, { type Model } from "mongoose";
import type { IUserAuthToken } from "@/schemas/types/user_auth_token.types.ts";
import { collectionOptions } from "./collection_options.ts";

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
