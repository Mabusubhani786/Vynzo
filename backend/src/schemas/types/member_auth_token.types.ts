import type mongoose from "mongoose";

export interface IMemberAuthToken {
  app_name: string;
  member_id: mongoose.Types.ObjectId;
  token_hash: string;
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
  memberId: string;
  tokenHash: string;
  expireDate: Date | undefined;
  limit: number | undefined;
  rotatedFrom: string | null;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface CreateSessionInput {
  memberId: string;
  tokenHash: string;
  expireDate: Date | undefined;
  limit: number | undefined;
  rotatedFrom: string | null;
  familyId: string;
  expiresAt: Date;
}
