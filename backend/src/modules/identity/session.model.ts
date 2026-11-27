import mongoose, { type Model } from "mongoose";

export interface IUserAuthToken {
  app_name: string;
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
  device_info?: string;
  ip_address?: string;
  created_date?: Date;
  updated_date?: Date;
}

const sessionSchema = new mongoose.Schema<IUserAuthToken>(
  {
    app_name: { type: String, trim: true, default: "vynzo" },
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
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
  {
    timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
    collection: "user_auth_token",
    versionKey: false,
  },
);

sessionSchema.index({ app_name: 1, user_id: 1 });

const UserAuthToken: Model<IUserAuthToken> =
  (mongoose.models.UserAuthToken as Model<IUserAuthToken>) ||
  mongoose.model<IUserAuthToken>("UserAuthToken", sessionSchema);

export default UserAuthToken;
