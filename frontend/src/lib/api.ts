import {
  isAccessTokenExpiringSoon,
  readSession,
  saveSession,
  updateAccessSession,
} from "@/lib/session-token.ts";
import { useAppStore } from "@/store/app-store.ts";

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown[];
}

export interface ApiFieldDetail {
  field: string;
  message: string;
}

export interface RefreshResult {
  access_token: string;
  member: Record<string, unknown>;
}

const isFieldDetail = (value: unknown): value is ApiFieldDetail => {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.field === "string" && typeof candidate.message === "string";
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiFieldDetail[];
  readonly requestId?: string;

  constructor(status: number, code: string, message: string, details: unknown[] = [], requestId?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details.filter(isFieldDetail);
    this.requestId = requestId;
  }
}

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

// Restore on page load so requests before bootstrap finishes still carry the token.
let accessToken: string | null = readSession()?.access_token ?? null;

export const setAccessToken = (token: string | null): void => {
  accessToken = token;
  if (token) updateAccessSession(token);
};

type ResponseMode = "json" | "blob" | "with-headers";

const execute = async <T>(path: string, options: RequestInit, mode: ResponseMode = "json"): Promise<T> => {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (path === "/api/v1/auth/login") {
    headers.delete("Authorization");
  } else if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (mode === "blob" && response.ok) return await response.blob() as T;
  const requestId = response.headers.get("X-Request-Id") ?? undefined;
  const payload = (await response.json().catch(() => {
    if (response.ok && response.status !== 204) {
      throw new ApiError(response.status, "invalid_response", "The server returned an incomplete response. Try again.", [], requestId);
    }
    return null;
  })) as
    | { data?: T; error?: ApiErrorBody; message?: string; error_details?: string | Omit<ApiErrorBody, "message"> }
    | null;

  if (!response.ok) {
    const details = payload?.error_details;
    throw new ApiError(
      response.status,
      payload?.error?.code ?? (typeof details === "string" ? details : details?.code) ?? "unknown",
      payload?.error?.message ?? payload?.message ?? "Something went wrong",
      payload?.error?.details ?? (typeof details === "object" ? details?.details : undefined),
      requestId,
    );
  }

  const data = payload && Object.hasOwn(payload, "data") ? payload.data : payload;
  return (mode === "with-headers" ? { data, headers: response.headers } : data) as T;
};

// Identical in-flight GETs share one promise (StrictMode effects, sibling components).
const inFlightGets = new Map<string, Promise<unknown>>();
const isAuthPath = (path: string): boolean => path.startsWith("/api/v1/auth/");

const requestOnce = <T>(path: string, options: RequestInit = {}): Promise<T> => {
  const method = (options.method ?? "GET").toUpperCase();
  if (method !== "GET") return execute<T>(path, options);

  const key = `${method} ${path} ${accessToken ?? ""}`;
  const pending = inFlightGets.get(key);
  if (pending) return pending as Promise<T>;

  const promise = execute<T>(path, options);
  inFlightGets.set(key, promise);
  const clear = () => {
    if (inFlightGets.get(key) === promise) inFlightGets.delete(key);
  };
  promise.then(clear, clear);
  return promise;
};

// One refresh at a time; concurrent 401s share the same rotation.
let refreshInFlight: Promise<RefreshResult> | null = null;

export const refreshSession = (): Promise<RefreshResult> => {
  if (!refreshInFlight) {
    const promise = request<RefreshResult>("/api/v1/auth/refresh", { method: "POST" }).then(
      (result) => {
        saveSession(result.access_token, result.member);
        setAccessToken(result.access_token);
        useAppStore.getState().hydrate();
        return result;
      },
    );
    refreshInFlight = promise;
    const clear = () => {
      refreshInFlight = null;
    };
    promise.then(clear, clear);
  }
  return refreshInFlight;
};

/** Retries once after rotating the refresh cookie when an access token expires. */
export const request = async <T>(
  path: string,
  options: RequestInit = {},
  retry = true,
  mode: ResponseMode = "json",
): Promise<T> => {
  if (retry && !isAuthPath(path) && accessToken && isAccessTokenExpiringSoon(accessToken)) {
    await refreshSession();
  }
  try {
    return await (mode === "json" ? requestOnce<T>(path, options) : execute<T>(path, options, mode));
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && retry && !isAuthPath(path)) {
      await refreshSession();
      return request<T>(path, options, false, mode);
    }
    throw error;
  }
};

export const requestBlob = (path: string): Promise<Blob> => request<Blob>(path, {}, true, "blob");

export const requestWithHeaders = <T>(path: string): Promise<{ data: T; headers: Headers }> =>
  request(path, {}, true, "with-headers");

export const apiFetch = <T>(path: string, options: RequestInit = {}): Promise<T> =>
  request<T>(path, options);
