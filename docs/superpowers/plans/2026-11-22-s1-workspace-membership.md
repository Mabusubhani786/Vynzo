# S1 Workspace & Membership Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Owner creates a workspace, invites a member, invitee accepts with the correct role; workspace data visible only to active members.

**Architecture:** Backend `workspace` module (models, repository, service, routes) using the existing identity patterns; frontend workspace context plus list/create/members/accept screens using the existing API client and shadcn/Tailwind tokens.

**Tech Stack:** Fastify 5, Zod 4, Mongoose 7, Vitest, React 19, TanStack Router.

**Spec:** `docs/superpowers/specs/2026-11-22-s1-workspace-membership-design.md`

## Global Constraints
- Singular collection names, snake_case DB keys; API envelope from `shared/utils/response.ts`.
- AuthZ server-side, deny by default; no invitation token in logs.
- No new npm dependencies; no git push; ask before committing.
- All commands from `backend/` unless stated.

## Review Focus
- Non-member cannot read workspace or member list (403/404-safe).
- Duplicate active invite returns 409.
- Accepted invite is single-use and email-bound.
- Creator gets OWNER membership.

---

### Task 1: Workspace models + repository + tests
Files: create `backend/src/modules/workspace/{workspace-membership.model.ts,invitation.model.ts,workspace.repository.ts,workspace.repository.test.ts}`; modify `workspace.model.ts`.

Interfaces produced: `WorkspaceRecord`, `MembershipRecord`, `InvitationRecord`, `WorkspaceRepository` with CRUD/membership/invitation methods; `createMemoryWorkspaceRepository()`.

- [ ] Write failing tests: schema collection names/unique indexes; create workspace + owner membership; duplicate active invite; single-use accept.
- [ ] Run tests → FAIL.
- [ ] Implement models and repository (memory + mongo).
- [ ] Run tests → PASS; `npm run build`.

### Task 2: Service + routes + tests
Files: create `backend/src/modules/workspace/{service.ts,routes.ts,service.test.ts}`; modify `backend/src/app/build-app.ts`.

- [ ] Write failing inject tests: register two users, create workspace, invite, accept, member list, non-member denied.
- [ ] Run → FAIL.
- [ ] Implement service (authZ, token hash/expiry, duplicate check) and routes.
- [ ] Register routes in build-app; regenerate OpenAPI.
- [ ] Run tests → PASS; `npm run verify` (build + tests + OpenAPI check).

### Task 3: Frontend screens
Files: create `frontend/src/features/workspace/*`, `frontend/src/routes/__mainLayout/workspaces.tsx`, `frontend/src/routes/__mainLayout/workspace-members.tsx`, `frontend/src/routes/__authLayout/invitation.tsx`; modify main layout menu.

- [ ] API client module for workspace endpoints.
- [ ] Workspace context with list/create/select.
- [ ] Screens: list/create/switch, members + invite/revoke, invitation accept.
- [ ] Accessible forms (labels, aria-invalid, error summary, busy state).
- [ ] Run frontend typecheck/build/lint.
