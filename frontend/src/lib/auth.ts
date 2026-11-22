import { request, setAccessToken, apiFetch } from "@/lib/api.ts";
import { clearSession, saveSession } from "@/lib/session-token.ts";

export interface AuthUser {
  id: string;
  user_id: string;
  workspace_id: string;
  role_codes: string[];
  app_name: string;
  name: string;
  email: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  user_name?: string;
  avatar?: string;
  is_active: boolean;
  created_date?: string;
  updated_date?: string;
  created_by?: string;
  updated_by?: string;
  createdAt: string;
}

interface AuthResult {
  user: AuthUser;
  access_token: string;
  refresh_token: string;
}

let currentUser: AuthUser | null = null;
let bootstrapPromise: Promise<void> | null = null;

export const getAuthUser = (): AuthUser | null => currentUser;
export const isAuthenticated = (): boolean => currentUser !== null;

/** Runs once from the root route before child guards evaluate. */
export const bootstrapAuth = (): Promise<void> => {
  if (!bootstrapPromise) {
    bootstrapPromise = request<AuthResult>("/api/v1/auth/refresh", { method: "POST" })
      .then((result) => {
        saveSession(result.access_token, result.refresh_token, result.user as unknown as Record<string, unknown>);
        setAccessToken(result.access_token);
        currentUser = result.user;
      })
      .catch(() => {
        setAccessToken(null);
        currentUser = null;
      });
  }
  return bootstrapPromise;
};

const applySession = (result: AuthResult): AuthUser => {
  saveSession(result.access_token, result.refresh_token, result.user as unknown as Record<string, unknown>);
  setAccessToken(result.access_token);
  currentUser = result.user;
  return result.user;
};

export const loginRequest = async (email: string, password: string): Promise<AuthUser> =>
  applySession(
    await request<AuthResult>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  );

export const registerRequest = async (
  name: string,
  email: string,
  password: string,
): Promise<AuthUser> =>
  applySession(
    await request<AuthResult>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  );

export const logoutRequest = async (): Promise<void> => {
  try {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
  } finally {
    setAccessToken(null);
    clearSession();
    currentUser = null;
  }
};
