import type mongoose from "mongoose";
import type { CreateSessionInput, SessionRecord } from "./member_auth_token.types.ts";

export interface IMember {
  app_name: string;
  member_id: string;
  workspace_id: string;
  role_code?: string;
  role_id: string;
  role_name?: string;
  name: string;
  email: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  member_name?: string;
  /** bcrypt hash at rest; never a plain password. */
  password: string;
  avatar?: string;
  is_active: boolean;
  created_date?: Date;
  updated_date?: Date;
  created_by?: string;
  updated_by?: string;
}

export type MemberDocument = mongoose.Document<unknown, object, IMember> & IMember;

export interface PublicMember {
  id: string;
  member_id: string;
  workspace_id: string;
  workspace_name: string;
  role_code: string;
  role_id: string;
  role_name: string;
  app_name: string;
  name: string;
  email: string;
  first_name: string | undefined;
  middle_name: string | undefined;
  last_name: string | undefined;
  member_name: string | undefined;
  avatar: string | undefined;
  is_active: boolean;
  created_date: string | undefined;
  updated_date: string | undefined;
  created_by: string | undefined;
  updated_by: string | undefined;
  createdAt: string;
}

export interface MemberRecord extends Omit<PublicMember, "workspace_name"> {
  passwordHash: string;
}

export interface Actor {
  member_id: string;
  email: string;
  name?: string;
  role_code?: string;
}

export interface IdentityRepository {
  findMemberByEmail(email: string): Promise<MemberRecord | null>;
  findMemberById(id: string): Promise<MemberRecord | null>;
  createMember(input: {
    name: string;
    email: string;
    passwordHash: string;
    member_id: string;
    workspace_id: string;
  }): Promise<MemberRecord>;
  createWorkspace(input: {
    app_name: string;
    workspace_id: string;
    name: string;
    owner_member_id: string;
  }): Promise<void>;
  updateMember(
    id: string,
    patch: { name?: string; updated_by?: string | undefined },
  ): Promise<MemberRecord | null>;
  updatePasswordHash(id: string, passwordHash: string): Promise<void>;
  createSession(input: CreateSessionInput): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  revokeSession(id: string): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
}

export interface IssuedAuth {
  member: PublicMember;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  maxAge: number;
}
