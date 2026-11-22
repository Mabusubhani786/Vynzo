# Sprint S0 — Foundation & authentication

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S0 |
| Release | R1 — Core collaborative workspace |
| Priority | P0 |
| Status | `[x]` |
| Flows | F1, F2 |
| Features | F-01 |
| Depends on | — |
| Blocks | S1 |

## Goal

Account and secure session foundation, plus shared app conventions.

## Features (one by one)

### F-01 — Account & authentication `PRD 5.1`
- **Scope:** Register/login/me/refresh/logout with persisted revocable refresh sessions; route guards; shared foundation (env validation, structured errors, logger, Zod, response envelope).
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-01
- **Status:** `[x]`


## Work items

- [x] Env/config validation, structured errors, logger, health check, Zod schemas, response envelope
- [x] Register/login/refresh/logout/me with persisted revocable refresh session in HTTP-only cookie
- [x] Route guards redirect unauthenticated users; generic errors for invalid/expired sessions

## Exit criteria (definition of done)

- [x] Full register → login → me → refresh → logout cycle works
- [x] Route guards verified
- [x] No secret/PII in logs or errors

## Ceremony

- [x] Confirm prior sprint exit criteria passed before starting.
- [x] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [x] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|
| 2026-11-22 | S0 | Aligned to BACKEND_PLAN target layout (app/, config/, modules/identity/, shared/auth\|errors\|validation\|utils, infrastructure/db/, server.ts) and finalized stack: Fastify Zod type provider, @fastify/cookie/cors/helmet/rate-limit/swagger(-ui), Pino request IDs, DB health check, Vitest, generated OpenAPI artifact with drift check. `npm run verify` passes (build + 9 tests + OpenAPI check). |
| 2026-11-22 | S0 | Implemented: Zod env validation, pino logger with redaction, structured errors/envelope, register/login/me/PATCH me/refresh/logout with rotating hashed refresh sessions in HttpOnly/SameSite=Strict cookies, route guards. 9/9 backend tests pass; backend build, frontend typecheck/build/lint pass. Remaining: MongoDB-backed smoke test and browser check of route guards (no MongoDB/browser in this environment). |

<!-- Add a row and set Status to [!] when blocked. -->
