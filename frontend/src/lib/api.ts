export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown[];
}

export interface ApiFieldDetail {
  field: string;
  message: string;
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

  constructor(status: number, code: string, message: string, details: unknown[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details.filter(isFieldDetail);
  }
}

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

let accessToken: string | null = null;

export const setAccessToken = (token: string | null): void => {
  accessToken = token;
};

export const request = async <T>(
  path: string,
  options: RequestInit = {},
): Promise<T> => {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const payload = (await response.json().catch(() => null)) as
    | { data?: T; error?: ApiErrorBody }
    | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? "unknown",
      payload?.error?.message ?? "Something went wrong",
      payload?.error?.details,
    );
  }

  return (payload?.data ?? payload) as T;
};

const isAuthPath = (path: string): boolean => path.startsWith("/api/v1/auth/");

/** Retries once after rotating the refresh cookie when an access token expires. */
export const apiFetch = async <T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> => {
  try {
    return await request<T>(path, options);
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      retry &&
      !isAuthPath(path)
    ) {
      const refreshed = await request<{ accessToken: string }>("/api/v1/auth/refresh", {
        method: "POST",
      });
      setAccessToken(refreshed.accessToken);
      return apiFetch<T>(path, options, false);
    }
    throw error;
  }
};
