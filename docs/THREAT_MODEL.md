# Vynzo backend — STRIDE threat model

Scope: `backend/src` as shipped (registered routes only, `src/app/build_app.ts:142-148`).
Companion policy doc: [SECURITY_PERMISSIONS.md](SECURITY_PERMISSIONS.md).
Method: STRIDE per DFD element, DREAD scoring (1-10 per axis, mean), mitigations owned before ship for every DREAD ≥ 7.

## Assets and trust boundaries

| Asset | Where |
|---|---|
| Member credentials / bcrypt hashes | `member` collection (`member.schema.ts:22`, `select:false`) |
| Access tokens (HS256 JWT) | response body, bearer header |
| Refresh tokens (opaque, 32B) | `vynzo_refresh` cookie + SHA-256 hash in `member_auth_token` |
| Invitation tokens + temp passwords | `invitation` collection as hashes; token in create/resend response |
| Workspace/project/task data | Mongoose collections, enforced by `workspaceAccess`/`projectAccess` |
| Webhook signing secrets | AES-256-GCM sealed, key derived from `JWT_SECRET` (`integration.controller.ts:36-38`) |
| Public project API keys | `integration` collection, hashed at rest |

Trust boundaries: browser → HTTPS API → Mongo; unauthenticated invitee → invitation routes; worker → allowlisted outbound webhook host; public API consumer → `/api/v1/public/project`.

## DFD → STRIDE coverage

| Element | S | T | R | I | D | E | Notes / evidence |
|---|---|---|---|---|---|---|---|
| Auth API (`identity.controller.ts`, `shared/auth/*`) | ● | ● | ● | ● | ● | ● | HS256 pinned `alg`/`typ`, constant-time compare, `type=access`, exp (`token.ts:66-93`); bearer reload + `is_active` (`authenticate.ts:34-44`) |
| Invitation flow (`workspace.controller.ts:336-569`) | ● | ● | ● | ● | ● | ● | 32B token/temp password, hashed, single-use, 48h TTL (`workspace.controller.ts:355-367`, `invitation.controller.ts:144-225`) |
| Workspace/project authorization (`workspace.controller.ts:150-179`, `domain.controller.ts:98-149`) | ● | ● | ● | ● | ● | ● | Every registered ID route resolves membership/grants; no BOLA/IDOR found on registered routes |
| Webhook worker (`integration.controller.ts:186-217`) | ● | ● | ● | ● | ● | ● | HTTPS-only, exact-origin allowlist, `redirect:"error"`, 8s timeout (`integration.rules.ts:4-12`) |
| Socket gateway (`shared/realtime/socket.ts:17-125`) | ● | ● | ● | ● | ● | ● | JWT + project access checked on join and on every event |
| Mongo data stores | — | ● | ● | ● | ● | — | Mongoose owns sparse/partial/TTL indexes; Prisma mirrors collections for index diffing |
| Env secrets (`config/env.ts`) | — | ● | — | ● | — | ● | Zod-validated at boot; field names only on failure; Pino redacts Bearer/cookie (`shared/errors/index.ts:47-66`) |

## Findings (calibrated DREAD)

| # | Threat | STRIDE | DREAD | Status |
|---|---|---|---|---|
| F1 | Stolen access token cannot be revoked: verification never checks `jti` against a denylist/session; logout revokes only the refresh family (`token.ts:66-93`, `authenticate.ts:37-43`, `identity.controller.ts:357-361`) | S, E | 6.4 | Open |
| F2 | Password change leaves all sessions live — no `revokeFamily` or access-token revocation (`identity.controller.ts:363-372`) | S, E | 6.6 | Open |
| F3 | No rate limit on invitation routes, including public `GET/POST /invitations/:token` and `/activate` (`workspace.routes.ts:249-468`; plugin is `global:false`, `build_app.ts:62`) | D | 7.0 | **Open, DREAD ≥ 7** |
| F4 | `JWT_SECRET` also derives the webhook encryption key — one compromise forges tokens and decrypts webhook secrets (`integration.controller.ts:36-38`) | I, E | 6.0 | Open |
| F5 | Public API keys have no expiry/revocation timestamps, only deletion (`integration.schema.ts:4-10`, `integration.controller.ts:127-134`) | S | 5.0 | Open |
| F6 | Outbound webhook allowlist is syntactic only; an allowlisted hostname resolving to a private IP is not blocked (`integration.rules.ts:4-12`). Default empty allowlist rejects all hooks | S, I | 4.6 | Accepted, config-dependent |
| F7 | Generic CRUD routes and `RestController` have no object-level checks, no Zod schemas, and forward arbitrary query filters into Mongo (`collection.routes.ts:27-53`, `rest.controller.ts:297-387`). Not registered (`security.test.ts:11-15`) | I, E | — | Latent — do not wire up as-is |
| F8 | `preSave` trusts client values already matching a bcrypt pattern; `stripPassword` removes `password` but not `passwordHash` (`identity.controller.ts:89-110`). Reachable only via F7 | T, I | — | Latent, fix before wiring F7 |
| F9 | Socket `allowRequest` permits requests with no `Origin` header (`socket.ts:30-39`) — non-browser clients still need valid JWT + project access | S | 3.2 | Accepted |

## Required mitigations

DREAD ≥ 7 (named owner required before ship):

- **F3 — invitation rate limiting.** Owner: backend maintainer. Add `config.rateLimit` to `validateInvitation`, `activateInvitation`, `acceptInvitation`, `createInvitation`, `resendInvitation`, `revokeInvitation`, `listInvitations` in `workspace.routes.ts` (same pattern as `auth.routes.ts:81-83`). Public token endpoints should get the tightest limit.

Recommended next, in order:

1. **F2** — call `revokeFamily` in `changePassword` and increment a token version in the member record, checked by `authenticate.ts`.
2. **F1** — denylist `jti` on logout, or bind access tokens to a session record; shorter `JWT_ACCESS_EXPIRES_IN_SECONDS` is a partial mitigation.
3. **F4** — derive webhook encryption from a dedicated `WEBHOOK_ENCRYPTION_KEY` env var, not `JWT_SECRET`.
4. **F5** — add `expires_at`/`revoked_at` to the integration API key schema and check them alongside `is_active`.
5. **F7/F8** — either delete the dormant generic CRUD path or add object-level checks + Zod + `passwordHash` stripping before it is ever registered.

## Verification

- Secret sweep: 28 hits, all false positives — 23 `sha512` integrity hashes in `package-lock.json`, 5 test-fixture passwords, 2 test JWT secrets. `.env` is gitignored and untracked. Zero genuine high/critical exposures.
- No inbound webhook receiver exists (`routes/integration.routes.ts:41-115`), so there is no inbound signature-verification surface to harden.
- No missing BOLA/IDOR check was found on any registered route taking an ID.
- Re-run `python3 <senior-security>/scripts/secret_scanner.py backend --format json --severity high` and this model after mitigation changes; the re-run is the done signal.
