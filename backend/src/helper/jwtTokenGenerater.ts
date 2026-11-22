export * from "../shared/auth/token.ts";
import { createRefreshToken } from "../shared/auth/token.ts";

/** Legacy alias kept only so the unregistered legacy controller still compiles. */
export const generateRefreshToken = (
  _payload?: unknown,
): { token: string; expiresAt: Date } => createRefreshToken();
