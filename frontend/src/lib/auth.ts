import { request, setAccessToken, apiFetch, refreshSession } from "@/lib/api.ts";
import { clearSession, readSession, saveSession } from "@/lib/session-token.ts";
import { useAppStore } from "@/store/app-store.ts";

export interface AuthMember {
  id: string;
  member_id: string;
  workspace_id: string;
  role_code: string;
  role_name: string;
  app_name: string;
  name: string;
  email: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  member_name?: string;
  avatar?: string;
  is_active: boolean;
  created_date?: string;
  updated_date?: string;
  created_by?: string;
  updated_by?: string;
  createdAt: string;
}

interface AuthResult {
  member: AuthMember;
  access_token: string;
}

let currentMember: AuthMember | null = null;
let bootstrapPromise: Promise<void> | null = null;

export const getAuthMember = (): AuthMember | null => currentMember;
// Guards must agree even when a one-shot refresh fails after login; the
// persisted session is the stable source, currentMember is what refresh populated.
export const isAuthenticated = (): boolean => currentMember !== null || readSession() !== null;

/** Runs once from the root route before child guards evaluate. */
export const bootstrapAuth = (): Promise<void> => {
  if (!bootstrapPromise) {
    bootstrapPromise = refreshSession()
      .then((result) => {
        currentMember = result.member as unknown as AuthMember;
      })
      .catch(() => {
        setAccessToken(null);
        clearSession();
        useAppStore.getState().clear();
        currentMember = null;
      });
  }
  return bootstrapPromise;
};

export const applySession = (result: AuthResult): AuthMember => {
  saveSession(result.access_token, result.member as unknown as Record<string, unknown>);
  setAccessToken(result.access_token);
  currentMember = result.member;
  useAppStore.getState().hydrate();
  return result.member;
};

export const loginRequest = async (email: string, password: string): Promise<AuthMember> =>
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
): Promise<AuthMember> =>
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
    currentMember = null;
    useAppStore.getState().clear();
  }
};
