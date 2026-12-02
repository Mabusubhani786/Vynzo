import { request, setAccessToken, apiFetch, refreshSession } from "@/lib/api.ts";
import { clearSession, readSession, saveSession } from "@/lib/session-token.ts";
import { useAppStore } from "@/store/app-store.ts";

export interface AuthUser {
  id: string;
  user_id: string;
  workspace_id: string;
  role_code: string;
  role_name: string;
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
}

let currentUser: AuthUser | null = null;
let bootstrapPromise: Promise<void> | null = null;

export const getAuthUser = (): AuthUser | null => currentUser;
// Guards must agree even when a one-shot refresh fails after login; the
// persisted session is the stable source, currentUser is what refresh populated.
export const isAuthenticated = (): boolean => currentUser !== null || readSession() !== null;

/** Runs once from the root route before child guards evaluate. */
export const bootstrapAuth = (): Promise<void> => {
  if (!bootstrapPromise) {
    bootstrapPromise = refreshSession()
      .then((result) => {
        currentUser = result.user as unknown as AuthUser;
      })
      .catch(() => {
        setAccessToken(null);
        clearSession();
        useAppStore.getState().clear();
        currentUser = null;
      });
  }
  return bootstrapPromise;
};

export const applySession = (result: AuthResult): AuthUser => {
  saveSession(result.access_token, result.user as unknown as Record<string, unknown>);
  setAccessToken(result.access_token);
  currentUser = result.user;
  useAppStore.getState().hydrate();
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
    useAppStore.getState().clear();
  }
};
