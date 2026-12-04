export interface StoredSession {
  access_token: string;
  decoded_token: Record<string, unknown>;
  member_data: Record<string, unknown>;
  member_id: string;
  role_id: string;
  role_name: string;
  name: string;
  email: string;
}

const KEYS = [
  "access_token",
  "decoded_token",
  "member_data",
  "member_id",
  "role_id",
  "role_name",
  "name",
  "email",
] as const;

const legacyKeys = { user_data: "member_data", user_id: "member_id" } as const;

function migrateSessionKeys(): void {
  for (const [legacy, current] of Object.entries(legacyKeys)) {
    const previous = sessionStorage.getItem(legacy);
    if (previous === null) continue;
    if (!sessionStorage.getItem(current)) sessionStorage.setItem(current, previous);
    sessionStorage.removeItem(legacy);
  }
}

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
  member_data: Record<string, unknown>,
): void => {
  const decoded_token = decodeAccessToken(access_token);
  const claim =
    decoded_token.member_data && typeof decoded_token.member_data === "object"
      ? (decoded_token.member_data as Record<string, unknown>)
      : {};
  const pick = (field: string): string => {
    if (typeof claim[field] === "string") return claim[field] as string;
    return typeof member_data[field] === "string" ? (member_data[field] as string) : "";
  };
  const member_id = pick("member_id");
  const role_id = pick("role_id") || pick("role_code");
  const role_name = pick("role_name");
  const name = pick("name");
  const email = pick("email");
  const storedMemberData = Object.keys(claim).length > 0 ? claim : member_data;
  const values: Record<string, string> = {
    access_token,
    decoded_token: JSON.stringify(decoded_token),
    member_data: JSON.stringify(storedMemberData),
    member_id,
    role_id,
    role_name,
    name,
    email,
  };
  try {
    sessionStorage.removeItem("refresh_token");
    for (const key of Object.keys(legacyKeys)) sessionStorage.removeItem(key);
    for (const key of KEYS) sessionStorage.setItem(key, values[key] ?? "");
  } catch {
    // Storage unavailable (private mode / quota) — in-memory token still works.
  }
};

export const readSession = (): StoredSession | null => {
  try {
    migrateSessionKeys();
    const access_token = sessionStorage.getItem("access_token") ?? "";
    sessionStorage.removeItem("refresh_token");
    if (!access_token) {
      clearSession();
      return null;
    }
    return {
      access_token,
      decoded_token: readJson("decoded_token"),
      member_data: readJson("member_data"),
      member_id: sessionStorage.getItem("member_id") ?? "",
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
    for (const key of Object.keys(legacyKeys)) sessionStorage.removeItem(key);
    sessionStorage.removeItem("refresh_token");
    sessionStorage.removeItem("vynzo_session"); // legacy blob from the previous shape
  } catch {
    // ignore
  }
};

export const updateAccessSession = (access_token: string): void => {
  const current = readSession();
  if (current) saveSession(access_token, current.member_data);
};
