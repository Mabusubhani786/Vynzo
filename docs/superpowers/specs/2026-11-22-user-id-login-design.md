# Design: UUID user_id, login by user_id + email + password, seeded user IDs

**Date:** 2026-11-22
**Status:** Approved with amendment — include workspace structure
**Size:** Small-to-medium change

## Intent

Login currently uses email + password and exposes a Mongo ObjectId as `id`. The user wants every account to have a unique UUID `user_id`, login to require `user_id` together with email and password, and the seeded user JSON to carry those IDs. The OWNER creates the workspace, creates users, and assigns roles — that workflow is later work; this change only prepares the identity layer.

## Goals

1. Unique UUID `user_id` on every user document, generated at creation.
2. A `workspace` collection with its own UUID `workspace_id` and consistent snake_case keys; every user carries `workspace_id`.
2. `POST /api/v1/auth/login` continues to require only `{ email, password }` (user decision 2026-11-22); `user_id` is identity data, not a login credential.
3. Public user payload and JWT include the `user_id` and existing `role_codes`.
4. `user.json` seeds six users with fixed UUIDs and their assigned roles.

## Non-goals

- No workspace creation/user-management/role-assignment **endpoints** in this change; the OWNER workflow is deferred. The workspace collection and its seed are included.
- No RBAC enforcement; roles remain data on the user.
- No unit-test changes and no commits/pushes — per explicit instruction, both are deferred until the user says.

## Constraints

- Database keys snake_case (`user_id`, `role_codes`); API public user keeps existing camelCase fields and adds `user_id`.
- Generic error responses: a wrong `user_id`, wrong email, or wrong password all produce the same 401 "Invalid credentials" — no account enumeration.
- Reuse existing bcrypt/JWT/session helpers; no new dependencies.

## Design

- **Model:** `userSchema` gains `user_id: String, required, unique, sparse`, defaulted by a `randomUUID()` in the repository's `createUser`; existing `email` uniqueness unchanged.
- **Types:** `IUser`, `PublicUser`, `UserRecord` gain `user_id`. `toPublicUser` returns it. `findUserByUserId(id)` added to the repository interface and both Mongo/in-memory implementations.
- **Service:** `login(repo, { email, password })` — unchanged behavior; `user_id` is not verified at login. `register` generates the UUID `user_id` and default workspace.
- **Routes:** `loginBody` remains `{ email, password }`; `userSchema` response adds `user_id`, `workspace_id`, `role_codes`; JWT `user_data` includes `user_id` and `role_codes`.
- **Workspace:** new `workspace` model/collection with `workspace_id` (UUID), `app_name`, `name`, `owner_user_id`, `status`, timestamps; unique `(app_name, workspace_id)`. `register` creates a default workspace for the new user; user documents carry `workspace_id`.
- **Seed:** new `workspace.json` seeds one default workspace; `user.json` gains fixed `user_id` and `workspace_id` per document; `key_fields` becomes `["app_name", "user_id", "email"]`; role assignments unchanged. The generic seeder supports the `workspace` collection.
- Login schema unchanged, so existing auth login tests keep their payload shape.

## What's left to the builder

Apply the changes above only to source and seed JSON. Do not add or edit tests. Do not commit, push, or run the test suite without the user's go-ahead.
