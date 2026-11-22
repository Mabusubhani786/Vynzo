import { request, setAccessToken, apiFetch } from "@/lib/api.ts";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

interface AuthResult {
  user: AuthUser;
  accessToken: string;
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
        setAccessToken(result.accessToken);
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
  setAccessToken(result.accessToken);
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
    currentUser = null;
  }
};
