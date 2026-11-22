# Generic JSON Seeder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add one JSON-driven seed runner for any registered collection (role, user) and seed a single user document through it, without breaking the existing role seed command.

**Architecture:** A generic envelope parser validates the JSON, a per-collection validator registry produces `$set` documents, and a shared `bulkWrite` upsert helper writes them. The existing role seed module is reused for role documents; user documents get a strict validator that requires a precomputed bcrypt hash.

**Tech Stack:** Node/TypeScript ESM, Mongoose 7, Zod 4, Vitest, tsx, Pino, bcryptjs.

**Spec:** [`docs/superpowers/specs/2026-11-22-generic-json-seeder-design.md`](../specs/2026-11-22-generic-json-seeder-design.md)

## Global Constraints

- snake_case keys; singular collection names; `app_name` defaults to `vynzo`.
- Registered collections: exactly `role` and `user` in this change.
- Do not modify `roles.json`, `roles.seed.ts`'s public functions, `scripts/seed-roles.ts`, or the `db:seed:roles` script.
- Zod strict validation before any DB write; unknown keys rejected; never delete documents.
- No new npm dependencies.
- All commands run from `backend/`. Tests use Vitest (`npm test`).
- Commit at the end of each task with a conventional commit message.

## Review Focus

- A plaintext password in a user JSON must be rejected before any write → Task 1 user-validator test.
- `--app other` must not touch `vynzo` documents → Task 1 parse test and Task 2 fake-model test.
- A repeated generic seed run must be a no-op → Task 1 stateful-fake test.
- Missing `key_fields` in a document must be rejected before any write → Task 1 parse test.
- The seeded user must be a real Mongoose user with an eligible role code → Task 2 user JSON test plus `npm run verify`.

---

### Task 1: Generic seed module and tests

**Files:**
- Modify: `backend/src/modules/identity/seeds/roles.seed.ts` (export `seedRoleSchema` only)
- Create: `backend/src/modules/identity/seeds/generic.seed.ts`
- Test: `backend/src/modules/identity/seeds/generic.seed.test.ts`

**Interfaces:**
- Consumes: `buildRoleUpserts`, `parseSeedFile`, `SeedCounts` from `roles.seed.ts` (existing exports); `seedRoleSchema` (new export from this task).
- Produces: `export interface CollectionSeed { app_name: string; collection: "role" | "user"; key_fields: string[]; documents: Record<string, unknown>[] }`.
- Produces: `export const parseCollectionSeed = (value: unknown, appName?: string): CollectionSeed`.
- Produces: `export interface CollectionUpsert { filter: Record<string, unknown>; update: { $set: Record<string, unknown> } }`.
- Produces: `export const buildCollectionUpserts = (seed: CollectionSeed): CollectionUpsert[]`.
- Produces: `export interface SeedModel { bulkWrite(operations: unknown[]): Promise<{ upsertedCount?: number; modifiedCount?: number }> }` and `export const seedCollection = async (model: SeedModel, seed: CollectionSeed): Promise<SeedCounts>`.

- [ ] **Step 1: Write the failing tests**

In `generic.seed.test.ts` import the new exports and assert:
  - `parseCollectionSeed({ app_name: "other", collection: "user", key_fields: ["app_name", "email"], documents: [{ email: "a@b.co" }] }, "vynzo")` returns `app_name: "vynzo"`.
  - It throws for an extra top-level key `unexpected_key`.
  - It throws when `key_fields` names a field missing from a document.
  - `buildCollectionUpserts` rejects a user document whose `password` is not a bcrypt hash (string matching `/^\$2[aby]\$\d{2}\$/`), and accepts a valid one.
  - For a `role` seed it produces a filter `{ app_name: "vynzo", role_code: "OWNER" }` (reuse a minimal valid role document with `role_name`, `scope`, `permissions`).
  - `seedCollection` with a stateful fake model (same pattern as `roles.seed.test.ts`) returns `{ inserted: 1, updated: 0, total: 1 }` on the first run and `{ inserted: 0, updated: 0, total: 0 }` on the second, and every operation has `upsert: true`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/modules/identity/seeds/generic.seed.test.ts`
Expected: FAIL (`generic.seed.ts` does not exist).

- [ ] **Step 3: Export `seedRoleSchema`**

In `roles.seed.ts`, change `const seedRoleSchema = z.strictObject({...})` to `export const seedRoleSchema = z.strictObject({...})`. No behavior change.

- [ ] **Step 4: Implement the generic module**

In `generic.seed.ts`:
  - `appNameSchema` identical to the role seeder (`^[A-Za-z0-9_][A-Za-z0-9_-]*$`).
  - `parseCollectionSeed`: Zod `strictObject` over `app_name`, `collection` (`z.enum(["role","user"])`), `key_fields` (`z.array(z.string().min(1)).min(1)`), `documents` (`z.array(z.record(z.string(), z.unknown())).min(1)`); apply the optional `appName` override; then throw if any document lacks a non-empty value for any key field.
  - `buildCollectionUpserts`: for `role`, validate each document with `seedRoleSchema`, build a legacy `SeedFile` and delegate to `buildRoleUpserts`, mapping results to `CollectionUpsert`; for `user`, use a strict schema (`email` valid, `name` min 1, `password` bcrypt regex, `role_codes` string[] default `["MEMBER"]`, `is_active` default true) and build `$set` with `app_name` injected.
  - `seedCollection`: one `bulkWrite` of `updateOne` ops with `upsert: true`, counts as in `seedRoles`.

- [ ] **Step 5: Run tests and full suite**

Run: `npm test -- src/modules/identity/seeds/generic.seed.test.ts && npm test`
Expected: all new tests PASS; full suite green; then `npm run build` clean.

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/identity/seeds/roles.seed.ts backend/src/modules/identity/seeds/generic.seed.ts backend/src/modules/identity/seeds/generic.seed.test.ts
git commit -m "feat: add generic JSON seed parser and runner"
```

---

### Task 2: User seed JSON, CLI, and docs

**Files:**
- Create: `backend/src/modules/identity/seeds/user.json`
- Create: `backend/scripts/seed.ts`
- Modify: `backend/package.json`
- Modify: `README.md`
- Test: `backend/src/modules/identity/seeds/generic.seed.test.ts` (add one test)

**Interfaces:**
- Consumes: `parseCollectionSeed`, `buildCollectionUpserts`, `seedCollection` from Task 1; `Role`, `User` models.

- [ ] **Step 1: Write the failing test**

Add to `generic.seed.test.ts`: read `user.json` from disk, `parseCollectionSeed` it, assert `collection === "user"`, exactly one document, that document's `role_codes` contains `OWNER`, and `buildCollectionUpserts` accepts it (bcrypt password valid).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/modules/identity/seeds/generic.seed.test.ts`
Expected: FAIL (user.json missing).

- [ ] **Step 3: Create user.json**

Generate a bcrypt hash with `bcryptjs` for a single development password. Write `user.json` in the generic envelope with `collection: "user"`, `key_fields: ["app_name", "email"]`, and one document: `email: "admin@vynzo.local"`, `name: "Seed Admin"`, the generated `password` hash, `role_codes: ["OWNER"]`, `is_active: true`. Add a JSON-incompatible note only in README (JSON has no comments), not in the file.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/modules/identity/seeds/generic.seed.test.ts`
Expected: PASS.

- [ ] **Step 5: Add the CLI and package script**

Create `scripts/seed.ts`: require `--file` (relative to `backend/`), parse `--app` override using the same flag-validation rule as `seed-roles.ts` (reject flag-like values), read/parse JSON, resolve model via `{ role: Role, user: User }`, call `connectDB()`, `seedCollection(model as SeedModel, seed)`, log counts via the shared logger, disconnect in `finally`, exit non-zero on failure. Add `"db:seed": "tsx scripts/seed.ts"` to `backend/package.json`. Do not change `db:seed:roles`.

- [ ] **Step 6: Update README**

Add a short section: `npm run db:seed -- --file src/modules/identity/seeds/user.json [--app <name>]`, the JSON envelope shape, and a prominent warning that `user.json` contains a bcrypt hash of a known development password — rotate it before any shared/production use.

- [ ] **Step 7: Full verification**

Run: `cd backend && npm run verify`
Expected: build clean, all Vitest tests pass, OpenAPI check current.

- [ ] **Step 8: Commit**

```bash
git add backend/src/modules/identity/seeds/user.json backend/scripts/seed.ts backend/package.json README.md backend/src/modules/identity/seeds/generic.seed.test.ts
git commit -m "feat: add db:seed command with a seeded user document"
```
