export interface PublicUser {
  id: string;
  user_id: string;
  workspace_id: string;
  role_codes: string[];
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

/** Persistence boundary for identity. Routes/services never touch Mongoose directly. */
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
