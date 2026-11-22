# Design: Roles collection, structured identity keys, and JSON role seed

**Date:** 2026-11-22
**Status:** Approved 2026-11-22 (with singular collection names)

## Intent

Vynzo needs a first-class `role` collection with predictable keys, the same key discipline across `user` and `user_auth_token`, and a checked-in JSON file of pre-set roles that can be inserted into MongoDB for a named app with one command. This is foundation work for later server-side authorization; it does not implement authorization itself.

## Goals

1. One canonical key schema for `roles`, `users`, and auth sessions.
2. Pre-set role definitions committed as JSON (not hand-typed into a shell).
3. An idempotent command that seeds those roles for an app name (`--app`, default `vynzo`).
4. Reuse the existing connection, models, and conventions; no new dependencies.

## Non-goals

- No RBAC enforcement, permission middleware, or role API endpoints yet.
- No per-workspace/project role assignment (that was approach B).
- No deletion or migration of the unused legacy `jwt_auth` collection.
- No deployment infrastructure.

## Constraints

- MongoDB + Mongoose 7; snake_case database keys (house convention).
- App discriminator `app_name` defaults to `vynzo` everywhere; a seed run only touches its own app.
- Seed must be repeatable: upsert, never delete, never duplicate.
- No secrets in the JSON or logs; the command uses the existing `.env` connection.

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Formalize existing role collection; `role_codes[]` on user; keep `user_auth_token` as token store; JSON + `db:seed:roles` | Smallest change, reuses existing collection; roles are app-wide, not per-workspace | **Chosen** |
| B | Add scoped `user_roles` + `user_auth_tokens` collections | Exact workspace/project scopes, but 2–3 extra models and more migration work | Rejected for this release |
| C | Seed `roles` only | Least code, but leaves users/token keys unstructured | Rejected — misses the request |

## Design

### 1. `role` collection (canonical keys)

Defined in `backend/src/modules/identity/role.model.ts`; the legacy `backend/src/modules/role.model.ts` becomes a re-export shim so its unused controller still compiles.

| Key | Type | Notes |
|---|---|---|
| `app_name` | string, default `vynzo` | App discriminator |
| `role_code` | string, uppercase | Unique together with `app_name` |
| `role_name` | string | Human label |
| `scope` | `workspace \| project \| team` | Primary scope label |
| `description` | string, optional | Short purpose |
| `permissions` | string[] | Action strings, e.g. `task.create`, `board.view` |
| `is_system` | boolean, default `true` | Seeded role; not user-editable |
| `is_active` | boolean, default `true` | Soft-disable |
| `created_date`, `updated_date` | Date | Mongoose timestamps |

Indexes: unique `(app_name, role_code)`; `(app_name, scope, is_active)`.
Legacy note: the old file had a global unique index on `role_code`. If a non-empty legacy `roles` collection exists, its old global `role_code` index and data are not migrated; no data migration is included. Same cutover note applies to legacy `users` and `auth_sessions` data: the app will now read `user` and `user_auth_token`.

### 2. `user` collection

Keep `email`, `name`, `password` (bcrypt hash), `is_active`, timestamps. Add:

- `app_name`: string, default `vynzo`.
- `role_codes`: string[], default `["MEMBER"]` — references `role.role_code`, no duplicated role data.

### 3. `user_auth_token` collection

Keep `user_auth_token` as the only token store (hashed `token_hash`, `family_id`, `rotated_from`, `expires_at`, `revoked_at`, `device_info`, `ip_address`, timestamps). Add `app_name`: string, default `vynzo`, indexed with `(app_name, user_id)`.

No role snapshot is stored in the token/session: permissions are resolved from the user at request time, so a role change cannot leave a stale token with old rights.

### 4. Seed JSON

`backend/src/modules/identity/seeds/roles.json`:

```json
{
  "app_name": "vynzo",
  "roles": [
    { "role_code": "OWNER", "role_name": "Workspace Owner", "scope": "workspace", "description": "...", "permissions": ["..."], "is_system": true }
  ]
}
```

Seven pre-set roles derived from PRD §3.3 and `SECURITY_PERMISSIONS.md`: `OWNER`, `ADMIN`, `PROJECT_MANAGER`, `MEMBER`, `VIEWER`, `TEAM_LEAD`, `TEAM_MEMBER`. Each `permissions` array is the explicit action list from the permission matrix for that role.

### 5. Seed command

`npm run db:seed:roles [-- --app <name>]` → `tsx scripts/seed-roles.ts`:

1. Load `.env` via the existing db config; connect with `connectDB()`.
2. Read and Zod-validate the JSON (all keys above required/typed; unknown keys rejected).
3. Upsert each role by `(app_name, role_code)`; set all defined fields on update; never delete roles absent from the file.
4. Log counts (`inserted`, `updated`, `skipped`) using the shared Pino logger; disconnect; exit non-zero on failure.

A pure `buildRoleUpserts(json)` helper is extracted so the key mapping and upsert filter can be unit-tested without MongoDB (Vitest, one small test).

### 6. Docs

- `docs/DATA_MODEL.md`: canonical key tables for the three collections.
- `README.md`: document `npm run db:seed:roles` and the `--app` flag.

## What's left to the builder

Implement the design above after approval, following the existing module/repository conventions. Keep the change to models, seed JSON, seed script, one test, and docs — no API routes or authorization logic.
