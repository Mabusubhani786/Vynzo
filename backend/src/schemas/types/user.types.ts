import type mongoose from "mongoose";
import type { CreateSessionInput, SessionRecord } from "./user_auth_token.types.ts";

export interface IUser {
  app_name: string;
  user_id: string;
  workspace_id: string;
  role_code: string;
  role_id: string;
  role_name: string;
  name: string;
  email: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  user_name?: string;
  /** bcrypt hash at rest; never a plain password. */
  password: string;
  avatar?: string;
  is_active: boolean;
  created_date?: Date;
  updated_date?: Date;
  created_by?: string;
  updated_by?: string;
}

export type UserDocument = mongoose.Document<unknown, object, IUser> & IUser;

export interface PublicUser {
  id: string;
  user_id: string;
  workspace_id: string;
  role_code: string;
  role_id: string;
  role_name: string;
  app_name: string;
  name: string;
  email: string;
  first_name: string | undefined;
  middle_name: string | undefined;
  last_name: string | undefined;
  user_name: string | undefined;
  avatar: string | undefined;
  is_active: boolean;
  created_date: string | undefined;
  updated_date: string | undefined;
  created_by: string | undefined;
  updated_by: string | undefined;
  createdAt: string;
}

export interface UserRecord extends PublicUser {
  passwordHash: string;
}

export interface Actor {
  user_id: string;
  email: string;
  name?: string;
  role_code?: string;
}

export interface IdentityRepository {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    user_id: string;
    workspace_id: string;
  }): Promise<UserRecord>;
  createWorkspace(input: {
    app_name: string;
    workspace_id: string;
    name: string;
    owner_user_id: string;
  }): Promise<void>;
  updateUser(
    id: string,
    patch: { name?: string; updated_by?: string | undefined },
  ): Promise<UserRecord | null>;
  updatePasswordHash(id: string, passwordHash: string): Promise<void>;
  createSession(input: CreateSessionInput): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  revokeSession(id: string): Promise<void>;
  revokeFamily(familyId: string): Promise<void>;
}

export interface IssuedAuth {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  maxAge: number;
}
