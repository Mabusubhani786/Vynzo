# Roles, structured identity keys, and JSON role seed — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a canonical `role` collection with app-scoped pre-set roles, align `user` and `user_auth_token` keys, and provide an idempotent `db:seed:roles` command driven by checked-in JSON.

**Architecture:** Formalize the existing unused role model in the identity module, keep the hashed token store as the only auth-token collection, and keep role data in one place: `role` documents, referenced by `role_codes` on `user`. The seed is a JSON file plus a pure parser/upsert-builder and a thin CLI that reuses the existing Mongoose connection.

**Tech Stack:** Node/TypeScript ESM, Fastify project conventions, Mongoose 7, Zod 4, Vitest, tsx, Pino.

**Spec:** [`docs/superpowers/specs/2026-11-22-roles-and-seed-design.md`](../specs/2026-11-22-roles-and-seed-design.md)

## Global Constraints

- Collection names are singular with no trailing `s`: exactly `role`, `user`, `user_auth_token`.
- All database keys are snake_case with `_` between words (e.g. `app_name`, `role_code`, `user_name`, `token_hash`).
- `app_name` defaults to `vynzo` on all three collections.
- No new npm dependencies. No API endpoints and no authorization enforcement in this change.
- Seed upserts by `(app_name, role_code)` only; never deletes roles, never duplicates.
- Do not migrate or delete legacy `roles`, `users`, `auth_sessions`, or `jwt_auth` data.
- All commands run from `backend/`. Tests use Vitest (`npm test`).
- Commit after each task with a conventional commit message.

## Review Focus

- Re-running the seed twice must not duplicate roles or silently overwrite user-created roles → Task 3 fake-model test counts `inserted`/`updated` on repeated runs.
- `--app other` must not touch `vynzo` roles → Task 2 test asserts `app_name` override in the upsert filter.
- Malformed or unknown keys in the JSON must be rejected before any DB write → Task 2 test asserts `parseSeedFile` throws on an unknown key.
- Renamed collections must not leave the app silently reading old empty collections → Task 1 tests assert `collection.collectionName` values.
- Existing users must get a valid default role → Task 1 test asserts `role_codes` default is `["MEMBER"]`.

---

### Task 1: Canonical collection schemas

**Files:**
- Create: `backend/src/modules/identity/role.model.ts`
- Modify: `backend/src/modules/role.model.ts` (re-export shim)
- Modify: `backend/src/modules/identity/user.model.ts`
- Modify: `backend/src/modules/identity/session.model.ts`
- Modify: `backend/src/modules/identity/mongo.repository.ts` (model import rename only)
- Test: `backend/src/modules/identity/collection-schemas.test.ts`

**Interfaces:**
- Produces: `export default Role` (`Model<IRole>`), `export interface IRole` with keys `app_name`, `role_code`, `role_name`, `scope`, `description?`, `permissions`, `is_system`, `is_active`, `created_date?`, `updated_date?`.
- Produces: `export default UserAuthToken` replacing `AuthSession`; collection `user_auth_token`; adds `app_name`.
- Consumes: nothing from later tasks.

- [ ] **Step 1: Write the failing test**

Create `collection-schemas.test.ts` asserting, using the exported Mongoose models (no DB connection):
  - `Role.collection.collectionName === "role"`, `Role.schema.path("app_name")` exists, `Role.schema.path("role_code")` exists, and `Role.schema.indexes()` contains a unique index on `["app_name", "role_code"]`.
  - `User.collection.collectionName === "user"`, `User.schema.path("app_name")` exists, and `new User({}).role_codes` deep-equals `["MEMBER"]`.
  - `UserAuthToken.collection.collectionName === "user_auth_token"` and `UserAuthToken.schema.path("app_name")` exists.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/modules/identity/collection-schemas.test.ts`
Expected: FAIL (module/model exports missing or collection names still plural).

- [ ] **Step 3: Implement the schemas**

In `identity/role.model.ts` define `IRole` and a Mongoose schema with all keys from the spec's table, `timestamps: { createdAt: "created_date", updatedAt: "updated_date" }`, `collection: "role"`, indexes `unique { app_name: 1, role_code: 1 }` and `{ app_name: 1, scope: 1, is_active: 1 }`. Default `app_name: "vynzo"`, `is_system: true`, `is_active: true`, `permissions: []`. Use `(mongoose.models.Role as Model<IRole>) || mongoose.model<IRole>("Role", roleSchema)` as in the other identity models.

Replace the body of legacy `modules/role.model.ts` with `export { default } from "@/modules/identity/role.model.ts"; export type { IRole } from "@/modules/identity/role.model.ts";`.

In `identity/user.model.ts`: add `app_name` (String, default `vynzo`), `role_codes` (`[String]`, default `["MEMBER"]`), keep all existing keys/hooks, change `collection: "users"` to `collection: "user"`.

In `identity/session.model.ts`: rename the registered model to `UserAuthToken`, change `collection: "auth_sessions"` to `collection: "user_auth_token"`, add `app_name` (String, default `vynzo`), add index `{ app_name: 1, user_id: 1 }`.

In `identity/mongo.repository.ts`: change the `AuthSession` import/identifier to `UserAuthToken`. No other repository logic changes.

- [ ] **Step 4: Run test and full verification**

Run: `npm test -- src/modules/identity/collection-schemas.test.ts && npm run build`
Expected: schema test PASS; `tsc` clean (legacy controllers still compile through the shim).

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/identity/role.model.ts backend/src/modules/role.model.ts backend/src/modules/identity/user.model.ts backend/src/modules/identity/session.model.ts backend/src/modules/identity/mongo.repository.ts backend/src/modules/identity/collection-schemas.test.ts
git commit -m "feat: add canonical role/user/auth-token collection schemas"
```

---

### Task 2: Seed JSON and pure parse/build logic

**Files:**
- Create: `backend/src/modules/identity/seeds/roles.json`
- Create: `backend/src/modules/identity/seeds/roles.seed.ts`
- Test: `backend/src/modules/identity/seeds/roles.seed.test.ts`

**Interfaces:**
- Consumes: `IRole` from Task 1 (type only).
- Produces: `export interface SeedRoleInput` (`role_code`, `role_name`, `scope`, `description?`, `permissions`, `is_system?`); `export interface SeedFile` (`app_name`, `roles: SeedRoleInput[]`).
- Produces: `export const parseSeedFile = (value: unknown, appName?: string): SeedFile` — Zod-validates, rejects unknown keys, uppercases `role_code`, overrides `app_name` when `appName` is supplied.
- Produces: `export const buildRoleUpserts = (seed: SeedFile): Array<{ filter: { app_name: string; role_code: string }; update: { $set: Omit<IRole, "created_date" | "updated_date"> } }>`.

- [ ] **Step 1: Write the failing test**

In `roles.seed.test.ts`, import `parseSeedFile` and `buildRoleUpserts` and assert:
  - `parseSeedFile({ app_name: "other", roles: [{ role_code: "owner", role_name: "Workspace Owner", scope: "workspace", permissions: ["board.view"] }] }, "vynzo")` returns `app_name: "vynzo"` and `role_code: "OWNER"`.
  - `parseSeedFile` throws when the object has an extra key `unexpected_key`.
  - `buildRoleUpserts(seed)[0].filter` deep-equals `{ app_name: "vynzo", role_code: "OWNER" }` and its `$set` includes `is_system: true` and `permissions: ["board.view"]`.
  - The checked-in `roles.json` parses successfully and contains exactly these seven codes: `OWNER`, `ADMIN`, `PROJECT_MANAGER`, `MEMBER`, `VIEWER`, `TEAM_LEAD`, `TEAM_MEMBER`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/modules/identity/seeds/roles.seed.test.ts`
Expected: FAIL (modules do not exist).

- [ ] **Step 3: Create the seed JSON**

Write `roles.json` with `{ "app_name": "vynzo", "roles": [...] }`. Use the seven codes above. Derive each `permissions` array from PRD §3.3 / `docs/SECURITY_PERMISSIONS.md` using action strings (`workspace.view`, `workspace.edit`, `workspace.settings.edit`, `member.invite`, `member.remove`, `project.create`, `project.manage`, `board.view`, `task.create`, `task.edit`, `task.move`, `task.delete`, `comment.create`, `activity.view`). `OWNER` gets the full set; `ADMIN` gets all except `workspace.settings.edit` and ownership transfer; `PROJECT_MANAGER` gets project/board/task actions; `MEMBER` gets view/create/edit/move/comment; `VIEWER` gets view-only; `TEAM_LEAD` and `TEAM_MEMBER` get task actions scoped by the team. Use snake_case keys only.

- [ ] **Step 4: Implement the parser and builder**

In `roles.seed.ts` define the Zod schema strictly (unknown keys rejected), implement `parseSeedFile` (uppercase `role_code`, apply optional `appName` override), and `buildRoleUpserts` (one entry per role with the exact filter and `$set` shape from the Interfaces block; do not include timestamps in `$set`).

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/modules/identity/seeds/roles.seed.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/identity/seeds/roles.json backend/src/modules/identity/seeds/roles.seed.ts backend/src/modules/identity/seeds/roles.seed.test.ts
git commit -m "feat: add pre-set role JSON and idempotent upsert builder"
```

---

### Task 3: Seed command and documentation

**Files:**
- Modify: `backend/src/modules/identity/seeds/roles.seed.ts` (add `seedRoles`)
- Modify: `backend/src/modules/identity/seeds/roles.seed.test.ts` (add execution test)
- Create: `backend/scripts/seed-roles.ts`
- Modify: `backend/package.json`
- Modify: `docs/DATA_MODEL.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: `Role` from Task 1, `parseSeedFile`/`buildRoleUpserts` from Task 2.
- Produces: `export type SeedCounts = { inserted: number; updated: number; total: number }` and `export const seedRoles = async (model: Model<IRole>, seed: SeedFile): Promise<SeedCounts>` — performs one `bulkWrite` of updateOne ops with `upsert: true` and maps `upsertedCount`/`modifiedCount` to the counts.

- [ ] **Step 1: Write the failing test**

Add to `roles.seed.test.ts` a test that passes a fake model with a `bulkWrite(ops)` mock returning `{ upsertedCount: 2, modifiedCount: 1 }`. Assert `seedRoles` returns `{ inserted: 2, updated: 1, total: 3 }` and that every op is an `updateOne` whose `filter` has `app_name` and `role_code`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/modules/identity/seeds/roles.seed.test.ts`
Expected: FAIL (`seedRoles` is not exported).

- [ ] **Step 3: Implement `seedRoles`**

Add the function to `roles.seed.ts` exactly as specified in Interfaces. Use `Role.bulkWrite` semantics through the injected model; do not call `connectDB()` inside this function.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/modules/identity/seeds/roles.seed.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Add the CLI script and package command**

Create `scripts/seed-roles.ts`: parse `--app` and `--file` from `process.argv` (defaults: app from JSON, file `src/modules/identity/seeds/roles.json`); read the file, call `parseSeedFile`, call `connectDB()`, call `seedRoles(Role, seed)`, log counts via the shared Pino logger, `mongoose.disconnect()`, exit non-zero on any error. Add `"db:seed:roles": "tsx scripts/seed-roles.ts"` to `backend/package.json`.

- [ ] **Step 6: Update docs**

In `docs/DATA_MODEL.md`, replace/append canonical key tables for `role`, `user`, and `user_auth_token` exactly as in the spec, noting singular collection names and `app_name` scoping. In `README.md`, add a short `npm run db:seed:roles` section with the `--app <name>` and `--file <path>` options and the idempotency note.

- [ ] **Step 7: Run full verification**

Run: `cd backend && npm run verify`
Expected: build clean, all Vitest tests pass (existing 16 + new schema/seed tests), OpenAPI check current (no routes changed).

- [ ] **Step 8: Commit**

```bash
git add backend/src/modules/identity/seeds/roles.seed.ts backend/src/modules/identity/seeds/roles.seed.test.ts backend/scripts/seed-roles.ts backend/package.json docs/DATA_MODEL.md README.md
git commit -m "feat: add db:seed:roles command and document identity schema"
```
