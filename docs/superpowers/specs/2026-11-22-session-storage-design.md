# Design: structured session storage after login

**Date:** 2026-11-22
**Status:** Proposed — awaiting approval
**Size:** Small change

## Intent

After login/register/refresh, the frontend should keep a structured session in `sessionStorage`: `access_token`, `refresh_token`, and the decoded access-token payload. It must be read on bootstrap, updated on refresh, and cleared on logout.

## Goals

1. Backend returns `refresh_token` in the auth envelope (it is currently only in an HTTP-only cookie, invisible to JS).
2. Frontend stores `{ access_token, refresh_token, decoded }` under one `sessionStorage` key.
3. Bootstrap restores from that store; refresh updates it; logout clears it.
4. Malformed stored data is discarded safely.

## Non-goals

- No UI redesign; the UI/UX skill has no applicable design task here.
- No moving the refresh cookie out of HTTP-only — it stays as the authoritative server-side session.
- No test files, commits, or pushes (standing instruction).

## Constraints

- No new dependencies: JWT payload decoding uses `atob` + `JSON.parse` in the browser.
- The decoded payload is informational only; authorization never trusts it.
- snake_case keys in stored JSON, matching the API response.

## Approaches

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Backend returns refresh_token; one `session-token.ts` helper owns sessionStorage; api.ts/auth.ts use it | Small, centralized, keeps cookie as source of truth | **Chosen** |
| B | Store only access_token in sessionStorage, refresh_token stays cookie-only | Less exposure, but cannot show/store refresh token as asked | Rejected — misses requirement |
| C | Put tokens in Redux/Zustand persisted state | New state layer for one record | Rejected — unnecessary |

## Design

- **Backend `routes.ts`:** `authResponse` adds `refresh_token: z.string()`; register/login/refresh handlers send `refresh_token: result.refreshToken`. OpenAPI regenerated.
- **New `frontend/src/lib/session-token.ts`:**
  - `decodeAccessToken(token)` → base64url payload object, `{}` on failure.
  - `saveSession(access_token, refresh_token)` → writes `{ access_token, refresh_token, decoded }` under `vynzo_session`.
  - `readSession()` → validated read; returns `null` and removes corrupt data.
  - `clearSession()` → removes the key.
  - `updateAccessSession(access_token)` → refreshes token + decoded, preserves refresh_token.
- **`api.ts`:** `setAccessToken(null)` clears the store; `setAccessToken(token)` updates the stored access token/decoded payload; refresh-on-401 keeps working with the new response shape.
- **`auth.ts`:** `AuthResult` gains `refresh_token`; `applySession` and `bootstrapAuth` call `saveSession`; `logoutRequest` clears via `setAccessToken(null)`.

## What's left to the builder

Implement after approval, no tests/commits. Verify with backend + frontend builds and a one-off decode check.

## Amendment (same day, approved)

Stored session keys are now exactly: `access_token`, `decoded_token`, `refresh_token`, `user_data`, `user_id`, `role_id`. The backend `user` model additionally stores `role_id` and `role_name` (seeded from `roles.json`; registrations default to `MEMBER` / `Member`), and auth responses include them.
