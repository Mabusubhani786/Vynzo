import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getEnv } from "../../config/env.ts";

interface TokenPayload {
  sub: string;
  member_name: string;
  member_data?: Record<string, unknown>;
  type: "access" | "refresh";
  iat: number;
  exp: number;
  jti: string;
}

interface GeneratedToken {
  token: string;
  expiresAt: Date;
}

const base64Url = (value: Buffer | string): string =>
  Buffer.from(value)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

const fromBase64Url = (value: string): Buffer =>
  Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");

const signHs256 = (signingInput: string, secret: string): string =>
  base64Url(createHmac("sha256", secret).update(signingInput).digest());

const getJwtSecret = (): string => getEnv().JWT_SECRET;

const generateToken = (
  payload: Omit<TokenPayload, "iat" | "exp" | "jti" | "type">,
  type: "access" | "refresh",
): GeneratedToken => {
  const now = Math.floor(Date.now() / 1000);
  const expiresIn =
    type === "access"
      ? getEnv().JWT_ACCESS_EXPIRES_IN_SECONDS
      : getEnv().JWT_REFRESH_EXPIRES_IN_SECONDS;
  const tokenPayload: TokenPayload = {
    ...payload,
    type,
    iat: now,
    exp: now + expiresIn,
    jti: randomBytes(16).toString("hex"),
  };
  const encodedHeader = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const encodedPayload = base64Url(JSON.stringify(tokenPayload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  return {
    token: `${signingInput}.${signHs256(signingInput, getJwtSecret())}`,
    expiresAt: new Date(tokenPayload.exp * 1000),
  };
};

export const generateAccessToken = (payload: {
  sub: string;
  member_name: string;
  member_data?: Record<string, unknown>;
}): GeneratedToken => generateToken(payload, "access");

/** Returns verified identity and expiry without exposing the token to long-lived sockets. */
export const verifyAccessTokenClaims = (token: string): { subject: string; expiresAt: number } | null => {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [encodedHeader, encodedPayload, signature] = parts as [string, string, string];
  try {
    const header = JSON.parse(fromBase64Url(encodedHeader).toString("utf8")) as {
      alg?: string;
      typ?: string;
    };
    if (header.alg !== "HS256" || header.typ !== "JWT") return null;

    const expected = Buffer.from(signHs256(`${encodedHeader}.${encodedPayload}`, getJwtSecret()));
    const actual = Buffer.from(signature);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

    const payload = JSON.parse(fromBase64Url(encodedPayload).toString("utf8")) as TokenPayload;
    if (payload.type !== "access" || typeof payload.sub !== "string") return null;
    if (!Number.isSafeInteger(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { subject: payload.sub, expiresAt: payload.exp * 1000 };
  } catch {
    return null;
  }
};

export const verifyAccessToken = (token: string): string | null =>
  verifyAccessTokenClaims(token)?.subject ?? null;

/** Refresh tokens are opaque random strings, rotated on every refresh. */
export const createRefreshToken = (): GeneratedToken => {
  const expiresIn = getEnv().JWT_REFRESH_EXPIRES_IN_SECONDS;
  return {
    token: randomBytes(32).toString("base64url"),
    expiresAt: new Date(Date.now() + expiresIn * 1000),
  };
};

export const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");
