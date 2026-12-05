# Vynzo Implementation Plan

> **For agentic workers:** Use this as the master execution plan. For each feature slice, create a detailed task plan following `writing-plans` before coding. Do not start implementation without confirming the slice scope and acceptance criteria.

## Goal

Deliver Vynzo's P0 core journey reliably: **Sign in -> Create workspace -> Invite member -> Create project -> Open board -> Create task -> Assign/move task -> Collaborate in real time -> Track progress**.

## Constraints (from PRD/Tech Stack)

- Keep existing foundation: React 19/Vite 8/TanStack Router/Tailwind/shadcn, Fastify 5/Node TS/Mongoose/MongoDB.
- Modular monolith; REST authoritative; Socket.IO confirmed events only after persist.
- Zod validation; centralized server-side authZ; no private data leaks.
- Deployment infrastructure on hold; no cloud/IaC/deploy workflows now.
- Domain rule: **every project must have at least one Team; every task must belong to a Team**. One-level subtasks Release 2.

## Phase 0 - Foundation (Day 1 start)

### Deliverables
- Env/config validation, structured errors, Pino logger, health checks.
- Zod schemas and response envelope conventions.
- Auth baseline: register/login/me/logout/refresh with persisted revocable refresh sessions.
- Frontend app providers: TanStack Router loaders, API client, auth bootstrap, route guards, toast/error states.

### Files/areas
- Backend: `src/app/*`, `src/modules/identity/*`, `src/shared/*`, `src/config/*`
- Frontend: `src/lib/api/*`, `src/lib/query/*`, `src/features/auth/*`, `src/routes/*`

### Acceptance
- User can register/sign in/sign out; protected route redirects; refresh works; invalid credentials safe.

## Phase 1 - Workspace, Project & Team (Day 1)

### Deliverables
- Workspace CRUD minimal (create/list/get), membership, owner role.
- Invitation create/validate/accept/revoke with token hash+expiry+single-use.
- Project create/list/get with required initial Team; project-team association; primary board + default columns bootstrap atomically.
- Team CRUD minimal and project team listing.
- Frontend onboarding, workspace dashboard, project list/create with Team.

### Acceptance
- Owner creates workspace; invites member; invitee accepts; authorized user creates project with initial Team; board loads default columns.

## Phase 2 - Board & Tasks (Day 1-2)

### Deliverables
- Column/task CRUD, required Team validation, assignee eligibility checks, task versioning.
- Move/reorder endpoint with expected version and conflict response.
- Board UI, task detail sheet, create/edit/assign/delete with required Team.
- Board drag-and-drop with keyboard controls, optimistic update and rollback.

### Acceptance
- Task CRUD persists with required Team; DnD persists order; stale version returns conflict and UI reconciles.

## Phase 3 - Realtime & Permissions (Day 2)

### Deliverables
- Socket.IO server with auth handshake and authorized room joins.
- Confirmed events for task/column mutations after DB commit.
- Client realtime handlers: dedupe eventId, reconnect refetch/reconcile, sync status.
- Centralized permission checks on all endpoints and socket joins.

### Acceptance
- Two sessions see task create/move without refresh; unauthorized user cannot join room; removed member loses access; failed mutation emits no success event.

## Phase 4 - P1 Hardening (if time)

### Deliverables
- Comments, activity feed, notifications, project progress summary.
- Search/filter by status/priority/assignee/due state.
- Basic tests: auth, permissions, move conflict, realtime.

### Acceptance
- Comment/activity/notification flows respect authorization; core P0 E2E tests pass.

## Phase 5 - Team Hardening (P0/P1)

### Deliverables
- Team membership management, team lead/member roles, project-team constraints.
- Team filter/views, team workload summary, last-active-team protection.
- Permission rules: team membership != project access.

### Acceptance
- Task always has Team; unauthorized/non-associated Team rejected; cannot remove last active project Team without replacement.

## Phase 6 - Release 2+

- One-level subtasks, leaf-task progress, attachments, reminders/calendar and planning reports. The MongoDB outbox handles durable delivery. Rich text and advanced reporting require a scope decision. Deployment infrastructure remains on hold until approved.

## Cross-Cutting Checklist

- [ ] Every protected endpoint has authN + authZ.
- [ ] All input validated with Zod.
- [ ] No secrets/tokens/private data in logs/errors/events.
- [ ] Mutations atomic where needed; version conflicts handled.
- [ ] Realtime events emitted only after persist.
- [ ] Loading/empty/error/denied/reconnecting states in UI.
- [ ] Keyboard/focus/labels/contrast/accessible DnD fallback.
- [ ] Tests for core journey and permission denial.

## E2E Acceptance Matrix

| Flow | Test | Expected |
|---|---|---|
| F1 Auth+Workspace | register/login/create workspace | user lands in workspace dashboard |
| F3 Invite | owner invites, invitee accepts | correct membership role |
| F4 Project bootstrap | create project with initial Team | project has Team, board has 4 default columns |
| F5 Task CRUD | create/edit/assign/delete | persisted, team required, authorized, visible |
| F6 Move/reorder | drag within/across columns | order persists after refresh |
| F7 Realtime | two browsers same board | other sees confirmed change |
| Conflict | stale version move | 409 + client reconciles |
| Revocation | remove member during session | no further access/events |

## Risks / Mitigations

| Risk | Mitigation |
|---|---|
| Scope creep | Protect P0 journey; defer P1/P2. |
| Realtime inconsistency | Persist-first, eventId/version, reconnect refetch. |
| Permission leaks | Centralized server checks + negative tests. |
| DnD complexity | Simple position strategy + keyboard fallback. |
| Auth/session bugs | Persisted refresh sessions, rotation, revocation tests. |

## Definition of Done (MVP)

P0 journey works end-to-end on desktop/mobile widths, permissions enforced server-side, realtime sync confirmed, no critical errors, docs updated (`docs/E2E_FLOWS.md`, `docs/DESIGN_DIRECTION.md`, `docs/FRONTEND_PLAN.md`, `docs/BACKEND_PLAN.md`, this plan).
