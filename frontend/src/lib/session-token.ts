export interface StoredSession {
  access_token: string;
  decoded_token: Record<string, unknown>;
  refresh_token: string;
  user_data: Record<string, unknown>;
  user_id: string;
  role_id: string;
  role_name: string;
  name: string;
  email: string;
}

const KEYS = [
  "access_token",
  "decoded_token",
  "refresh_token",
  "user_data",
  "user_id",
  "role_id",
  "role_name",
  "name",
  "email",
] as const;

const decodeBase64Url = (value: string): string => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return atob(padded);
};

const REFRESH_WINDOW_MS = 10 * 60 * 1000;

/** Informational only — never use decoded claims for authorization decisions. */
export const decodeAccessToken = (token: string): Record<string, unknown> => {
  try {
    const payload = token.split(".")[1];
    if (!payload) return {};
    const parsed = JSON.parse(decodeBase64Url(payload)) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
};

/** True when the access token expires within ten minutes or has no usable exp. */
export const isAccessTokenExpiringSoon = (token: string): boolean => {
  const exp = decodeAccessToken(token).exp;
  if (typeof exp !== "number") return true;
  return exp * 1000 - Date.now() <= REFRESH_WINDOW_MS;
};

const readJson = (key: string): Record<string, unknown> => {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
};

export const saveSession = (
  access_token: string,
  refresh_token: string,
  user_data: Record<string, unknown>,
): void => {
  const decoded_token = decodeAccessToken(access_token);
  const claim =
    decoded_token.user_data && typeof decoded_token.user_data === "object"
      ? (decoded_token.user_data as Record<string, unknown>)
      : {};
  const pick = (field: string): string => {
    if (typeof claim[field] === "string") return claim[field] as string;
    return typeof user_data[field] === "string" ? (user_data[field] as string) : "";
  };
  const user_id = pick("user_id");
  const codes = claim.role_codes ?? user_data.role_codes;
  const firstCode = Array.isArray(codes) && typeof codes[0] === "string" ? codes[0] : "";
  const role_id = pick("role_id") || firstCode;
  const role_name = pick("role_name");
  const name = pick("name");
  const email = pick("email");
  const storedUserData = Object.keys(claim).length > 0 ? claim : user_data;
  const values: Record<string, string> = {
    access_token,
    decoded_token: JSON.stringify(decoded_token),
    refresh_token,
    user_data: JSON.stringify(storedUserData),
    user_id,
    role_id,
    role_name,
    name,
    email,
  };
  try {
    for (const key of KEYS) sessionStorage.setItem(key, values[key] ?? "");
  } catch {
    // Storage unavailable (private mode / quota) — in-memory token still works.
  }
};

export const readSession = (): StoredSession | null => {
  try {
    const access_token = sessionStorage.getItem("access_token") ?? "";
    const refresh_token = sessionStorage.getItem("refresh_token") ?? "";
    if (!access_token || !refresh_token) {
      clearSession();
      return null;
    }
    return {
      access_token,
      refresh_token,
      decoded_token: readJson("decoded_token"),
      user_data: readJson("user_data"),
      user_id: sessionStorage.getItem("user_id") ?? "",
      role_id: sessionStorage.getItem("role_id") ?? "",
      role_name: sessionStorage.getItem("role_name") ?? "",
      name: sessionStorage.getItem("name") ?? "",
      email: sessionStorage.getItem("email") ?? "",
    };
  } catch {
    clearSession();
    return null;
  }
};

export const clearSession = (): void => {
  try {
    for (const key of KEYS) sessionStorage.removeItem(key);
    sessionStorage.removeItem("vynzo_session"); // legacy blob from the previous shape
  } catch {
    // ignore
  }
};

export const updateAccessSession = (access_token: string): void => {
  const current = readSession();
  if (current) saveSession(access_token, current.refresh_token, current.user_data);
};
