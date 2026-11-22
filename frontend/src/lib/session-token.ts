export interface StoredSession {
  access_token: string;
  decoded_token: Record<string, unknown>;
  refresh_token: string;
  user_data: Record<string, unknown>;
  user_id: string;
  role_id: string;
  name: string;
}

const KEYS = [
  "access_token",
  "decoded_token",
  "refresh_token",
  "user_data",
  "user_id",
  "role_id",
  "name",
] as const;

const decodeBase64Url = (value: string): string => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return atob(padded);
};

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
  const user_id =
    typeof user_data.user_id === "string"
      ? user_data.user_id
      : typeof decoded_token.user_id === "string"
        ? decoded_token.user_id
        : "";
  const role_id =
    typeof user_data.role_id === "string"
      ? user_data.role_id
      : Array.isArray(user_data.role_codes) && typeof user_data.role_codes[0] === "string"
        ? user_data.role_codes[0]
        : "";
  const name =
    typeof user_data.name === "string"
      ? user_data.name
      : ((decoded_token.user_data as Record<string, unknown> | undefined)?.name as string) ?? "";
  const values: Record<string, string> = {
    access_token,
    decoded_token: JSON.stringify(decoded_token),
    refresh_token,
    user_data: "{}",
    user_id,
    role_id,
    name,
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
      name: sessionStorage.getItem("name") ?? "",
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
  if (current)
    saveSession(access_token, current.refresh_token, { ...current.user_data, name: current.name });
};
