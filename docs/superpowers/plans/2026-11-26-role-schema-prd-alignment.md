# Role schema and PRD alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align the role collection and role-derived user data with the five PRD roles and remove unused permissions.

**Architecture:** Change only the role collection's field names (`code`, `name`), audit fields and seed data. Keep user, workspace-membership and invitation field names; change their values to PRD codes and names. Run the seed and backfill scripts so the live DB matches.

**Tech Stack:** Node.js, TypeScript (ESM), Fastify 5, Mongoose 7, Zod, Vitest, React 19, Zustand.

**Spec:** `docs/superpowers/specs/2026-11-26-role-schema-prd-alignment-design.md`

## Global Constraints

- Role codes: exactly `OWNER`, `ADMIN`, `PROJECT_MANAGER`, `TEAM_LEAD`, `EMPLOYEE`.
- Role names: exactly `Owner`, `Admin`, `Project Manager`, `Team Lead`, `Employee`.
- Role document fields: `code`, `name`, `created_by`, `updated_by`; no `permissions`.
- Audit default value: `System`; when a user performs the write, use that user's `user_name`, never the Mongo `_id`.
- User document keeps `name` (person), `role_codes`, `role_id`, `role_name`; public token claim keeps `role_name`.
- Workspace membership and invitation documents keep `role_code`.

## Review Focus

- Stale hardcoded role `_id` values in seed JSON — role lookup must resolve by `code`; Task 3 tests `resolveRole` with an empty `role_id`.
- User `name` collision — user `role_name` must not be renamed; Task 2 test asserts both `name` and `role_name` paths exist on the user schema.
- Token/session key stability — `role_name` must remain in the public user and JWT claim; Task 3 test asserts `toPublicUser` output keys.
- Invitation role values — `MEMBER` and `VIEWER` must be rejected, `EMPLOYEE` accepted; Task 4 test asserts the Zod enum.
- Frontend menu key — store must map `Owner`, not `Workspace Owner`; Task 4 test/verification asserts the mapping.

---

### Task 1: Role schema, seed contract and seed data

**Files:**
- Modify: `backend/src/modules/identity/role.model.ts`
- Modify: `backend/src/modules/identity/seeds/roles.seed.ts`
- Modify: `backend/src/modules/identity/seeds/roles.json`
- Test: `backend/src/modules/identity/collection-schemas.test.ts`
- Test: `backend/src/modules/identity/seeds/roles.seed.test.ts`

**Interfaces:**
- Produces: `IRole` with `code: string`, `name: string`, `created_by: string`, `updated_by: string`; no `permissions`.
- Produces: `seedRoleSchema` accepting `{ code, name, scope, description?, is_system }`.
- Produces: `buildRoleUpserts` filter `{ app_name, code }`.

- [ ] **Step 1: Write failing tests**
  - `collection-schemas.test.ts`: `Role.schema.path("code")` and `Role.schema.path("name")` defined; `Role.schema.path("permissions")` undefined; `Role.schema.path("created_by").defaultValue === "System"`.
  - `roles.seed.test.ts`: parsed seed codes equal `OWNER, ADMIN, PROJECT_MANAGER, TEAM_LEAD, EMPLOYEE`; names equal `Owner, Admin, Project Manager, Team Lead, Employee`; no role has `permissions`; upsert filter equals `{ app_name: "vynzo", code: "OWNER" }`.
- [ ] **Step 2: Run tests and confirm they fail**

  Run: `cd backend && npx vitest run src/modules/identity/collection-schemas.test.ts src/modules/identity/seeds/roles.seed.test.ts`

  Expected: FAIL on missing `code`/`name` paths and old seed values.
- [ ] **Step 3: Implement role schema and seed changes**
  - `role.model.ts`: rename `role_code` → `code`, `role_name` → `name`; remove `permissions`; add `created_by`/`updated_by` with default `"System"`; index `{ app_name: 1, code: 1 }`.
  - `roles.seed.ts`: rename Zod keys to `code`/`name`; drop `permissions`; filter and `$set` use `code`/`name`.
  - `roles.json`: five PRD roles with `code`/`name`, no `permissions`, no `_id`.
- [ ] **Step 4: Run tests and confirm they pass**

  Run: same command as Step 2. Expected: PASS.
- [ ] **Step 5: Commit**

  `git add ... && git commit -m "refactor: align role schema and seed with PRD roles"`

### Task 2: User schema and user seed data

**Files:**
- Modify: `backend/src/modules/identity/user.model.ts`
- Modify: `backend/src/modules/identity/seeds/user.json`
- Modify: `backend/src/modules/identity/seeds/generic.seed.ts`
- Test: `backend/src/modules/identity/collection-schemas.test.ts`
- Test: `backend/src/modules/identity/seeds/generic.seed.test.ts`

**Interfaces:**
- Consumes: `Role` five-role catalog from Task 1.
- Produces: user defaults `role_codes: ["EMPLOYEE"]`, `role_id: ""`, `role_name: "Employee"`, `created_by`/`updated_by` default `"System"`.
- Produces: `seedUserDocument.role_id` optional; `role_name` required.

- [ ] **Step 1: Write failing tests**
  - `new User({}).role_codes` equals `["EMPLOYEE"]`; `new User({}).role_name === "Employee"`; `new User({}).created_by === "System"`; `new User({}).updated_by === "System"`; `User.schema.path("name")` and `User.schema.path("role_name")` both defined.
  - `generic.seed.test.ts`: a user doc without `role_id` parses successfully; checked-in `user.json` role names are `Owner`, `Project Manager`, `Team Lead`.
- [ ] **Step 2: Run tests and confirm they fail**
- [ ] **Step 3: Implement user schema and seed data**
  - `user.model.ts`: update defaults as above; add `"System"` defaults to `created_by`/`updated_by`.
  - `user.json`: set `role_name` to PRD names; remove stale `role_id`; add `created_by`/`updated_by` as `"System"`.
  - `generic.seed.ts`: make `role_id` optional in `seedUserDocument`.
- [ ] **Step 4: Run tests and confirm they pass**
- [ ] **Step 5: Commit**

### Task 3: Role resolution, public user contract and backfill

**Files:**
- Modify: `backend/src/modules/identity/mongo.repository.ts`
- Modify: `backend/src/modules/identity/memory.repository.ts`
- Modify: `backend/src/scripts/backfill-role-names.ts`
- Modify: `backend/src/controllers/role.controller.ts`
- Test: `backend/src/modules/identity/identity.test.ts`

**Interfaces:**
- Consumes: `Role.code`, `Role.name` from Task 1.
- Produces: `resolveRole(roleId: string | undefined, roleCodes: string[] | undefined): Promise<{ role_id: string; role_name: string }>`.
- Produces: public user and JWT claim keep keys `role_codes`, `role_id`, `role_name` with PRD values.

- [ ] **Step 1: Write failing test**
  - With an empty `role_id` and `role_codes: ["OWNER"]`, `resolveRole` returns the live OWNER role `_id` and name `Owner`.
  - `toPublicUser` output contains `role_name`, never `name` as a role field.
- [ ] **Step 2: Run test and confirm it fails**
- [ ] **Step 3: Implement resolution**
  - `resolveRole`: find by `code` first, then by valid `_id`; read `code`/`name`; return `{ role_id, role_name }`.
  - Update the `RoleRef` projection to `code name`.
  - `memory.repository.ts`: defaults `["EMPLOYEE"]`, `""`, `"Employee"`.
  - `role.controller.ts`: projection `"name code description"`.
  - Keep `identity/service.ts`, `types.ts`, `routes.ts`, `shared/auth/authenticate.ts` keys unchanged.
- [ ] **Step 4: Run test and confirm it passes; run `npm run build`**
- [ ] **Step 5: Commit**

### Task 4: Authorization values and frontend menu key

**Files:**
- Modify: `backend/src/modules/workspace/routes.ts`
- Modify: `backend/src/modules/workspace/service.ts`
- Modify: `backend/src/modules/workspace/workspace.repository.test.ts`
- Modify: `backend/src/modules/workspace/workspace.routes.test.ts`
- Modify: `backend/src/modules/workspace/service.test.ts`
- Modify: `frontend/src/store/app-store.ts`

**Interfaces:**
- Consumes: PRD code `EMPLOYEE` from Task 1.
- Produces: invitation enum accepts `ADMIN`, `EMPLOYEE`; frontend menu map key `Owner`.

- [ ] **Step 1: Write failing tests**
  - Invitation payload `{ role_code: "MEMBER" }` rejected; `{ role_code: "EMPLOYEE" }` accepted.
  - Frontend store maps `Owner` to the owner menu config.
- [ ] **Step 2: Run tests and confirm they fail**
- [ ] **Step 3: Implement value changes**
  - `workspace/routes.ts`: enum `["ADMIN", "EMPLOYEE"]`; allow `EMPLOYEE` in member list responses.
  - Replace `MEMBER` with `EMPLOYEE` in workspace seeds/tests; remove `VIEWER` expectations.
  - `app-store.ts`: key `"Owner"` instead of `"Workspace Owner"`.
- [ ] **Step 4: Run backend workspace tests and frontend build**
- [ ] **Step 5: Commit**

### Task 5: Apply to live DB and verify

**Files:** none (commands only)

- [ ] **Step 1: Seed roles**

  Run: `cd backend && npm run db:seed:roles`

  Expected: five roles with `code`/`name`.
- [ ] **Step 2: Seed users**

  Run: `npm run db:seed -- --file src/modules/identity/seeds/user.json`

  Expected: three users with PRD role names and no stale `role_id`.
- [ ] **Step 3: Backfill existing users**

  Run: `npm run db:backfill-roles`

  Expected: `{"scanned":N,"updated":N}` and owner `role_name: "Owner"`.
- [ ] **Step 4: Full verification**
  - `cd backend && npm run build && npm test` — no new failures beyond the nine pre-existing ones.
  - `cd frontend && npm run build`.
- [ ] **Step 5: Commit any generated artifacts**

## Self-review

- Spec coverage: all five PRD roles, field renames, audit defaults, user seed alignment and frontend key are assigned to tasks.
- Step scan: each step has one checkable result; no algorithm transcript included.
- Type consistency: `code`, `name`, `role_name`, `role_codes` used consistently across tasks.
- Review Focus: five risks each pinned to a task test.
- Proportion: plan is shorter than the implementation it describes.
