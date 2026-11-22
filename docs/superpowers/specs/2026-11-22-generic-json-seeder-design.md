# Design: generic JSON seeder + one seeded user

**Date:** 2026-11-22
**Status:** Proposed — awaiting approval
**Size:** Small change

## Intent

The current seeder only understands roles. The user wants one common, JSON-driven seeding path that works for any supported collection, plus a single user document seeded through it.

## Goals

1. A generic seed runner that reads a JSON file, validates its shape, and upserts its documents into the declared collection.
2. Support `role` and `user` collections now; adding another collection means adding one registry entry, not rewriting the runner.
3. Seed one user document from JSON.
4. Do not break the existing `db:seed:roles` command, `roles.json`, or its tests.

## Non-goals

- No API endpoints, no auth changes, no RBAC enforcement.
- No multi-file "seed everything" command; one file per collection.
- No password hashing inside the seeder — the user model's existing bcrypt pre-save hook handles that only for document creation, so the seeded user must supply a **precomputed bcrypt hash** (decision: user chose "precomputed bcrypt hash in JSON").

## Constraints

- snake_case keys, singular collection names, `app_name` default `vynzo` (same as existing seed).
- Zod strict validation before any DB write; unknown keys rejected.
- Upsert on declared `key_fields`; never delete.
- No new npm dependencies; reuse Mongoose, Zod, Pino, Vitest.

## Approaches

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Generic runner + per-collection validator registry; keep role seed files untouched; add user JSON | Backward compatible, smallest change; role JSON uses its old shape, new files use the generic envelope | **Chosen** |
| B | One combined JSON with sections for all collections, one command seeds everything | Single file to edit, but adding a collection edits one growing file and partial runs are awkward | Rejected |
| C | Rewrite role seed to the generic envelope too | Uniform files, but touches working role seed tests and JSON for no functional gain | Rejected |

## Design

### Generic JSON envelope (new files only)

```json
{
  "app_name": "vynzo",
  "collection": "user",
  "key_fields": ["app_name", "email"],
  "documents": [
    {
      "email": "admin@vynzo.local",
      "name": "Seed Admin",
      "password": "<bcrypt hash>",
      "role_codes": ["OWNER"],
      "is_active": true
    }
  ]
}
```

`collection` is one of the registered names. `key_fields` must be present in every document and become the upsert filter; `app_name` is injected from the envelope/CLI override.

### Modules

- `backend/src/modules/identity/seeds/generic.seed.ts`
  - `parseCollectionSeed(value: unknown, appName?: string): CollectionSeed` — Zod strict parse of the envelope; validates `app_name`, `collection`, `key_fields`, `documents`.
  - `buildCollectionUpserts(seed: CollectionSeed): CollectionUpsert[]` — dispatches to the existing `buildRoleUpserts` for `role`, and a new strict `seedUserDocument` validator for `user`; injects `app_name` into each document's `$set`.
  - `seedCollection(model, seed): Promise<SeedCounts>` — one `bulkWrite` with `upsert: true`, same count shape as the role seeder.
- `backend/src/modules/identity/seeds/user.json` — one user with a precomputed bcrypt hash; documented as a development-only credential that must be rotated.
- `backend/scripts/seed.ts` — CLI: `--file` (required for generic runs), `--app` override; resolves model from a small registry (`role` → `Role`, `user` → `User`), connects DB, seeds, logs counts, disconnects, exits non-zero on failure.
- `backend/package.json` — add `"db:seed": "tsx scripts/seed.ts"`; leave `"db:seed:roles"` unchanged.

### Tests (Vitest)

- Generic envelope parse rejects unknown keys, applies `--app` override, and rejects invalid `key_fields`.
- Role documents routed through the generic runner produce the same `(app_name, role_code)` upserts as the existing role seeder.
- User documents require an email, a bcrypt-looking password hash, and `role_codes`; a plaintext password is rejected before any write.
- `seedCollection` is idempotent on a repeated run using the existing stateful-fake pattern.

### Docs

- `README.md`: document `npm run db:seed -- --file <path> [--app <name>]`, the envelope shape, and the warning about the committed hash.

## What's left to the builder

Implement the design above after approval, with tests first, keeping the existing role seed path untouched.
