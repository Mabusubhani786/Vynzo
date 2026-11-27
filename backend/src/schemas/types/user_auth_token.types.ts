import type mongoose from "mongoose";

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

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  accessToken: string | undefined;
  refreshToken: string | undefined;
  expireDate: Date | undefined;
  limit: number | undefined;
  rotatedFrom: string | null;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface CreateSessionInput {
  userId: string;
  tokenHash: string;
  accessToken: string | undefined;
  refreshToken: string | undefined;
  expireDate: Date | undefined;
  limit: number | undefined;
  rotatedFrom: string | null;
  familyId: string;
  expiresAt: Date;
}
