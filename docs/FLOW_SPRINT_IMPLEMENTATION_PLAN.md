# Vynzo — Flow-wise, Feature-wise Sprint Implementation Plan

> **Living execution plan.** This document is organized by end-to-end user **flow**, breaks each flow into individually trackable **features**, and assigns every feature to a numbered **sprint**. Update the `Status` field of each feature as work progresses.
>
> **Sources (do not duplicate — link):** [`PRD/Vynzo_PRD.md`](../PRD/Vynzo_PRD.md) · [`PRD/Vynzo_Technology_Stack.md`](../PRD/Vynzo_Technology_Stack.md) · [`docs/E2E_FLOWS.md`](./E2E_FLOWS.md) · [`docs/IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) · [`docs/API_CONTRACT.md`](./API_CONTRACT.md) · [`docs/DATA_MODEL.md`](./DATA_MODEL.md) · [`docs/TESTING_STRATEGY.md`](./TESTING_STRATEGY.md).
>
> When a detail (endpoint shape, field type, event payload) is needed, follow the linked source. This file answers **which feature, in which flow, in which sprint, and done or not.**

---

## 1. How to use this plan

- **One feature at a time.** Each feature has a stable ID (`F-01` … `F-30`), a PRD reference, a priority, a release, one or more flows, one sprint, endpoints, and acceptance criteria.
- **Status legend:** `[ ]` not started · `[~]` in progress · `[x]` done (acceptance criteria all met) · `[!]` blocked (note the blocker in the change log).
- **Sprint rule:** a feature may not be marked `[x]` until every acceptance checkbox under it is `[x]`. A sprint is "closed" only when all its features are `[x]` and its exit criteria pass.
- **Flow rule:** a flow is demonstrable only when every feature mapped to it in §3 is `[x]`.
- **Scope rule (PRD §12.4):** if time runs short, protect the complete P0 core journey before starting optional work:
  `Sign in → Create workspace → Create project → Open board → Create task → Move task → See the update in another session.`
- **Priority:** `P0` must have · `P1` should have · `P2` future. Release mapping follows PRD §18.

---

## 2. Product snapshot

- **Vynzo** — collaborative project-management app for small teams: workspaces → projects → teams → Kanban boards → tasks → realtime collaboration.
- **Core MVP journey:** Sign in → workspace → invite member → create project + initial team → open board → create task (team required) → assign/move task → see realtime updates.
- **Domain invariants (non-negotiable):**
  1. Every project must have **at least one active Team** before it is usable.
  2. Every task must belong to **exactly one eligible Team** (`teamId` required on create/update).
  3. Team membership ≠ project access; access is always re-checked server-side.
  4. Mutations persist before success events are broadcast; events carry `eventId`/`version` for dedupe/conflict resolution.
- **Stack constraint:** keep React 19 / Vite 8 / TanStack Router / Tailwind 4 / shadcn and Fastify 5 / Node TS / Mongoose / MongoDB. Modular monolith; REST authoritative; Socket.IO confirmed events only. Deployment infrastructure on hold until explicitly approved.

---

## 3. Traceability: Flow ↔ Feature ↔ Sprint

### 3.1 Flow map

```mermaid
flowchart LR
  F1[F1 Register + First Workspace] --> F2[F2 Sign In / Resume]
  F2 --> F3[F3 Invite Member]
  F2 --> F4[F4 Project + Initial Team + Board]
  F4 --> F5[F5 Task Create / Edit / Assign]
  F5 --> F6[F6 Move / Reorder]
  F6 --> F7[F7 Realtime Sync]
  F5 --> F8[F8 Comments / Activity / Notifications]
  F4 --> F9[F9 Team Management]
  F5 --> F10[F10 Subtasks - Release 2]
  F7 --> F11[F11 Search / Filter / Find Work]
  F8 --> F12[F12 Progress / Activity Dashboard]
  F3 --> F13[F13 Remove Member / Change Role]
```

### 3.2 Flow → features → sprints

| Flow (ID) | Name | Priority | Features | Sprints |
|---|---|---|---|---|
| F1 | Registration & first workspace | P0 | F-01, F-02 | S0, S1 |
| F2 | Sign in & resume | P0 | F-01, F-02, F-17 | S0, S1, S6, S9 |
| F3 | Workspace invitation | P0 | F-03 | S1, S6, S9 |
| F4 | Project, initial Team & board bootstrap | P0 | F-04, F-05, F-08 | S2 |
| F5 | Task create / edit / assign | P0 | F-06, F-09 | S3 |
| F6 | Move / reorder | P0 | F-10 | S4 |
| F7 | Realtime collaboration | P0 | F-12 | S5, S6 |
| F8 | Comments, activity, notifications | P1 | F-11, F-13, F-14 | S7 |
| F9 | Team management | P0/Core | F-05, F-17 | S2, S3, S9 |
| F10 | Subtasks | P2 (R2) | F-07 | S10 |
| F11 | Search, filter & find work | P1 | F-16 | S8, S13 |
| F12 | Progress & activity dashboard | P1 | F-15 | S8 |
| F13 | Remove member / change role | P1 | F-17 | S9 |

### 3.3 Sprint roadmap (full P0–P2 / Releases 1–4)

| Sprint | Theme | Flows | Features | Priority | Release | Exit criteria (one line) |
|---|---|---|---|---|---|---|
| S0 | Foundation & auth | F1, F2 | F-01 | P0 | R1 | Register/login/me/logout/refresh work; route guards redirect |
| S1 | Workspace & membership | F1, F2, F3 | F-02, F-03 | P0 | R1 | Owner creates workspace; invite created/accepted; members listed |
| S2 | Project, Team & board bootstrap | F4, F9 | F-04, F-05, F-08 | P0 | R1 | Project created with initial Team; board shows 4 default columns |
| S3 | Tasks & team ownership | F5, F9 | F-06, F-09 | P0 | R1 | Task requires Team; create/edit/assign/delete persists; version tracked |
| S4 | Ordering & drag-and-drop | F6 | F-10 | P0 | R1 | Move/reorder persists after refresh; conflict/rollback handled |
| S5 | Realtime collaboration | F7 | F-12 | P0 | R1 | Two sessions receive confirmed change; no leak to unauthorized |
| S6 | Permissions & revocation hardening | F2, F3, F7 | (cross-cutting authZ) | P0 | R1 | AuthN/authZ on every endpoint + socket join; removed member loses access |
| S7 | Comments, activity & notifications | F8 | F-11, F-13, F-14 | P1 | R1 | Comment/activity/notification flows authorized; no duplicate events |
| S8 | Dashboard, progress & search | F11, F12 | F-15, F-16 | P1 | R1 | Counts from persisted state; access-filtered; search/filter works |
| S9 | Member & role management refinements | F2, F3, F13, F9 | F-17 | P1 | R1 | Role changes/removal reflected in access + collaboration immediately |
| S10 | Subtasks & checklists | F10 | F-07 | P2 | R2 | One-level subtasks with required Team; parent progress accurate |
| S11 | Mentions & richer notifications | F8 | F-19 | P2 | R2 | Mentions notify only authorized recipients; deduped |
| S12 | Attachments, due dates & calendar | F10, F12 | F-20, F-21, F-22 | P2 | R2 | Upload validated; reminders scheduled; calendar view respects access |
| S13 | Saved views & advanced filters | F11 | F-23 | P2 | R2 | Saved views scoped to user/project; filters composable |
| S14 | Sprint planning & backlog | F11 | F-24 | P2 | R3 | Backlog items and sprints scoped to project; ordering persists |
| S15 | Timeline / Gantt, milestones & dependencies | F12 | F-25 | P2 | R3 | Timeline reflects persisted dates/dependencies; no access leaks |
| S16 | Workload, capacity & advanced reporting | F12 | F-26 | P2 | R3 | Reports use leaf work items; denominator explained |
| S17 | Custom workflows & configurable permissions | F4, F9 | F-18, F-27 | P2 | R4 | Custom statuses/roles validated; defaults unchanged |
| S18 | Integrations, API, audit & deferred P2 | F12 | F-28, F-29, F-30 | P2 | R4 | External access gated; audit export scoped; recurring tasks safe |

---

## 4. Feature catalog (one-by-one index)

| ID | Feature | PRD | Priority | Release | Flow(s) | Sprint |
|---|---|---|---|---|---|---|
| F-01 | Account & authentication | 5.1 | P0 | R1 | F1, F2 | S0 |
| F-02 | Workspace management | 5.2 | P0 | R1 | F1, F2 | S1 |
| F-03 | Invitations & membership | 5.3 | P0 | R1 | F3 | S1 |
| F-04 | Project management | 5.4 | P0 | R1 | F4 | S2 |
| F-05 | Team management (groups) | 5.5 | P0 | R1 | F4, F9 | S2 |
| F-06 | Team-based task ownership | 5.6 (part 1) | P0 | R1 | F5, F9 | S3 |
| F-07 | Subtasks & checklists | 5.6 (part 2) | P2 | R2 | F10 | S10 |
| F-08 | Board & column management | 5.7 | P0 | R1 | F4 | S2 |
| F-09 | Task management | 5.8 | P0 | R1 | F5 | S3 |
| F-10 | Drag-and-drop & ordering | 5.9 | P0 | R1 | F6 | S4 |
| F-11 | Comments & collaboration | 5.10 | P1 | R1 | F8 | S7 |
| F-12 | Realtime board synchronization | 5.11 | P0 | R1 | F7 | S5 |
| F-13 | Notifications | 5.12 | P1 | R1 | F8 | S7 |
| F-14 | Activity history | 5.13 | P1 | R1 | F8, F12 | S7 |
| F-15 | Dashboard & project progress | 5.14 | P1 | R1 | F12 | S8 |
| F-16 | Search & filters | 12.2, 11 | P1 | R1 | F11 | S8 |
| F-17 | Member/role management refinements | 5.2, 5.3, 5.5 | P1 | R1 | F2, F3, F13, F9 | S9 |
| F-18 | Multiple boards & custom workflows | 12.3, 18-R4 | P2 | R4 | F4 | S17 |
| F-19 | Mentions | 12.3, 18-R2 | P2 | R2 | F8 | S11 |
| F-20 | File attachments | 12.3, 18-R2 | P2 | R2 | F5 | S12 |
| F-21 | Due-date reminders | 12.3, 18-R2 | P2 | R2 | F12 | S12 |
| F-22 | Calendar & timeline views | 12.3, 18-R2/3 | P2 | R2 | F12 | S12 |
| F-23 | Saved views & advanced filters | 18-R2 | P2 | R2 | F11 | S13 |
| F-24 | Sprint planning & backlog | 12.3, 18-R3 | P2 | R3 | F11 | S14 |
| F-25 | Timeline/Gantt, milestones & dependencies | 18-R3 | P2 | R3 | F12 | S15 |
| F-26 | Workload, capacity & advanced reporting | 18-R3 | P2 | R3 | F12 | S16 |
| F-27 | Configurable permissions | 12.3, 18-R4 | P2 | R4 | F9 | S17 |
| F-28 | Integrations, import/export, public API & webhooks | 18-R4 | P2 | R4 | F12 | S18 |
| F-29 | Workspace audit & governance | 12.3, 18-R4 | P2 | R4 | F12 | S18 |
| F-30 | Recurring tasks | 12.3 | P2 | R4 | F5 | S18 |

---

## 5. Sprint details — flow by flow, feature by feature

### Release 1 — Core collaborative workspace (P0 → P1)

#### Sprint 0 — Foundation & authentication
- **Flows:** F1, F2 · **Outcome:** users can create an account and hold a secure, refreshable session.
- **Depends on:** nothing · **Blocks:** S1.

##### F-01 — Account & authentication `PRD 5.1` `P0` `R1` `S0`
- **Flows:** F1, F2
- **Endpoints:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET/PATCH /api/v1/auth/me`
- **Acceptance criteria:**
  - [x] Register validates required fields; duplicate unique identifier rejected; password hashed (bcryptjs).
  - [x] Login issues short-lived access token + persisted, revocable refresh session in HTTP-only SameSite cookie.
  - [x] Refresh rotates token; reuse detection revokes the session family.
  - [x] Invalid credentials / expired session → generic safe error; protected routes redirect unauthenticated users.
  - [x] Logout revokes refresh session and clears client cache; signed-out user cannot use protected actions.
  - [x] Profile view/update works (`GET/PATCH /api/v1/auth/me`).
  - [x] Shared foundation in place: env/config validation, structured errors, Pino logger, health check, Zod schemas, response envelope.
- **Status:** `[x]` — implemented and covered by 9 Vitest integration tests; generated OpenAPI contract is current.

- **Sprint 0 exit criteria:** register → login → me → refresh → logout works; route guards verified; no secret/PII in logs or errors.

---

#### Sprint 1 — Workspace & membership
- **Flows:** F1, F2, F3 · **Outcome:** owner creates a workspace and invites/accepts a member.
- **Depends on:** S0 · **Blocks:** S2.

##### F-02 — Workspace management `PRD 5.2` `P0` `R1` `S1`
- **Flows:** F1, F2
- **Endpoints:** `POST /workspaces`, `GET /workspaces`, `GET /workspaces/:workspaceId`, `PATCH /workspaces/:workspaceId`, `GET /workspaces/:workspaceId/members`
- **Acceptance criteria:**
  - [ ] Create workspace (name required; description/image optional); creator becomes owner atomically.
  - [ ] Workspace appears only to active members; switch between accessible workspaces works.
  - [ ] Authorized user can update details; non-admin cannot modify; private info not discoverable by non-members.
  - [ ] Member list shows role + status.
- **Status:** `[ ]`

##### F-03 — Invitations & membership `PRD 5.3` `P0` `R1` `S1`
- **Flows:** F3
- **Endpoints:** `POST /workspaces/:workspaceId/invitations`, `GET /invitations/:token`, `POST /invitations/:token/accept`, `POST /invitations/:invitationId/revoke`
- **Acceptance criteria:**
  - [ ] Invite requires email + allowed role; non-guessable single-use token with expiry; duplicate active invite prevented (409).
  - [ ] Invitee must authenticate/register before accepting; token never written to logs/analytics.
  - [ ] Expired / revoked / used / invalid token → safe unavailable state; intended identity only; accept creates correct membership + records activity.
  - [ ] Authorized user can revoke a pending invitation; later acceptance fails.
- **Status:** `[ ]`

- **Sprint 1 exit criteria:** owner creates workspace, invites member, invitee accepts with correct role; unauthorized enumeration returns 403/404-safe.

---

#### Sprint 2 — Project, initial Team & board bootstrap
- **Flows:** F4, F9 · **Outcome:** an authorized user creates a usable project with a Team and a board with default columns.
- **Depends on:** S1 · **Blocks:** S3, S4, S5.

##### F-04 — Project management `PRD 5.4` `P0` `R1` `S2`
- **Flows:** F4
- **Endpoints:** `POST /workspaces/:workspaceId/projects`, `GET /workspaces/:workspaceId/projects`, `GET /projects/:projectId`, `PATCH /projects/:projectId`, archive/delete
- **Acceptance criteria:**
  - [ ] Project has name; optional description/start/target dates/status/visibility; belongs to exactly one workspace.
  - [ ] Create requires initial Team (new or existing eligible) and creates Project↔Team association, primary board, and 4 default columns **atomically/recoverably** (PRD §13.9).
  - [ ] Unauthorized user cannot access project; data consistent after refresh; archived projects distinguished and hidden from active by default.
  - [ ] Overview shows basic info + progress.
- **Status:** `[ ]`

##### F-05 — Team management (groups) `PRD 5.5` `P0` `R1` `S2`
- **Flows:** F4, F9
- **Endpoints:** `POST/GET/PATCH /workspaces/:workspaceId/teams`, `POST/DELETE /teams/:teamId/members`, `POST/GET /projects/:projectId/teams`
- **Acceptance criteria:**
  - [ ] Create/rename/archive team; add/remove eligible workspace members; view permitted teams.
  - [ ] Project manager associates eligible teams to project; initial Team mandatory at project creation.
  - [ ] Team contains only active workspace members; team membership does not grant project access; team ownership never bypasses project authZ.
  - [ ] Last active project Team cannot be removed/archived while project active without a replacement or explicit archive.
  - [ ] Removing a team member updates future eligibility without deleting historical tasks/comments/activity.
  - [ ] Team roles limited to Team Lead / Team Member and supplement (do not replace) workspace/project roles.
- **Status:** `[ ]`

##### F-08 — Board & column management `PRD 5.7` `P0` `R1` `S2`
- **Flows:** F4
- **Endpoints:** `GET /projects/:projectId/board`, `POST /projects/:projectId/columns`, `PATCH /columns/:columnId`, `PATCH /columns/:columnId/reorder`, `DELETE /columns/:columnId`
- **Acceptance criteria:**
  - [ ] New project has default columns: To Do, In Progress, Review, Done.
  - [ ] Authorized users create/rename/reorder/delete columns; non-managers cannot change board structure.
  - [ ] Non-empty column cannot be deleted without explicit task disposition; order persists after refresh.
  - [ ] Board shows tasks grouped by column with useful empty, loading, error, and connectivity states.
- **Status:** `[ ]`

- **Sprint 2 exit criteria:** project has ≥1 Team, board loads 4 default columns, all three features `[x]`; partial init never leaves a misleading project.

---

#### Sprint 3 — Tasks & team ownership
- **Flows:** F5, F9 · **Outcome:** tasks are created/edited/assigned/deleted with required Team ownership.
- **Depends on:** S2 · **Blocks:** S4, S5, S7.

##### F-06 — Team-based task ownership `PRD 5.6 (part 1)` `P0` `R1` `S3`
- **Flows:** F5, F9
- **Acceptance criteria:**
  - [ ] Every task has project + required Team owner + optional individual assignee + reporter; status/priority/position recorded.
  - [ ] Task create/edit rejects missing/ineligible `teamId` (422/403); assignee must be eligible; Team must belong to workspace and be associated to project.
  - [ ] UI distinguishes team ownership from individual assignment; board/list/grouped views can filter by team.
  - [ ] Team task views: by status, by assignee, unassigned-individual (still Team-owned), overdue, parents with incomplete children, workload summary — without double counting.
- **Status:** `[ ]`

##### F-09 — Task management `PRD 5.8` `P0` `R1` `S3`
- **Flows:** F5
- **Endpoints:** `POST /projects/:projectId/tasks`, `GET /tasks/:taskId`, `PATCH /tasks/:taskId`, `PATCH /tasks/:taskId/move`, `DELETE /tasks/:taskId`
- **Acceptance criteria:**
  - [ ] Title required; column + eligible Team required; priority/due date optional; reporter + timestamps system-set; `version` starts at 1.
  - [ ] Edit/assign/delete with permission checks; eligible member/Team validation; `expectedVersion` on updates.
  - [ ] Task detail shows key fields + discussion; deleted/archived tasks leave active board results; history preserved per activity policy.
  - [ ] Direct ID access by unauthorized user → 403/404-safe; changes persist after refresh.
- **Status:** `[ ]`

- **Sprint 3 exit criteria:** task create/edit/assign/delete works, Team required, version tracked, unauthorized direct access rejected.

---

#### Sprint 4 — Ordering & drag-and-drop
- **Flows:** F6 · **Outcome:** moves/reorders persist and recover safely from conflicts.
- **Depends on:** S3 · **Blocks:** S5.

##### F-10 — Drag-and-drop & task ordering `PRD 5.9` `P0` `R1` `S4`
- **Flows:** F6
- **Endpoints:** `PATCH /tasks/:taskId/move` `{columnId, position, expectedVersion}`
- **Acceptance criteria:**
  - [ ] Move across columns and reorder within a column persist (server is source of truth); no duplicate/ambiguous positions.
  - [ ] Optimistic UI preview; on failure restore last confirmed state or reconcile with server.
  - [ ] Stale version → 409 conflict; client refetches/reconciles with "updated elsewhere" feedback.
  - [ ] Task cannot move to a board/project it does not belong to; deleted destination column → 409/404 + board refetch.
  - [ ] Keyboard-accessible alternative for drag-and-drop (dnd-kit + fallback).
- **Status:** `[ ]`

- **Sprint 4 exit criteria:** order survives refresh; conflict/failure never leaves a misleading board; keyboard path verified.

---

#### Sprint 5 — Realtime collaboration
- **Flows:** F7 · **Outcome:** two authorized sessions see confirmed changes without refresh.
- **Depends on:** S3, S4 · **Blocks:** S6, S7.

##### F-12 — Realtime board synchronization `PRD 5.11` `P0` `R1` `S5`
- **Flows:** F7
- **Events:** `task.created`, `task.updated`, `task.moved`, `task.deleted`, `column.*`, `comment.created`, `membership.changed`
- **Endpoints:** Socket.IO authenticated handshake; room `board:{boardId}`
- **Acceptance criteria:**
  - [ ] Auth handshake + server authZ before room join; channels scoped to board/project; unauthorized join denied.
  - [ ] Events emitted **only after DB commit**; carry `eventId`, `type`, `resourceId`, `projectId`, `boardId`, `actorId`, `version`, `occurredAt`, `payload`.
  - [ ] Client dedupes by `eventId`; stale/duplicate ignored; no duplicate tasks/comments.
  - [ ] Disconnect shows reconnecting status; reconnect refetches board snapshot and reconciles.
  - [ ] Failed mutation broadcasts no success event; removed member loses room access immediately/on next event; no private data crosses boundary.
- **Status:** `[ ]`

- **Sprint 5 exit criteria:** two sessions receive confirmed task change; unauthorized user cannot join; reconnect reconciles.

---

#### Sprint 6 — Permissions & revocation hardening (cross-cutting)
- **Flows:** F2, F3, F7 · **Outcome:** centralized authN/authZ everywhere; revocation takes effect.
- **Depends on:** S5 · **Blocks:** S7.
- **Work items (no new feature ID — enforce across F-01…F-12):**
  - [ ] Every protected endpoint has authN + server-side authZ (workspace → project → resource/team checks).
  - [ ] Every socket join and event validated against current membership.
  - [ ] Negative tests: unauthorized read/write, cross-workspace access, revoked member during active session, removed team member eligibility.
  - [ ] No secrets/tokens/private data in logs, errors, or events; generic error messages.
- **Sprint 6 exit criteria:** all protected endpoints + rooms covered by authZ; negative tests pass; revocation verified.

---

#### Sprint 7 — Comments, activity & notifications
- **Flows:** F8 · **Outcome:** discussion and audit trail collaborate safely.
- **Depends on:** S6 · **Blocks:** S8.

##### F-11 — Comments & collaboration `PRD 5.10` `P1` `R1` `S7`
- **Flows:** F8
- **Endpoints:** `GET/POST /tasks/:taskId/comments`, edit/delete own comment
- **Acceptance criteria:**
  - [ ] Authorized user adds comment (empty rejected); author + timestamp recorded; appears for other connected users without refresh.
  - [ ] Own comments editable/deletable per policy; admin moderation only if explicitly granted.
  - [ ] Comments visible only to users who can access the parent task; loading/empty/error states present.
- **Status:** `[ ]`

##### F-13 — Notifications `PRD 5.12` `P1` `R1` `S7`
- **Flows:** F8
- **Endpoints:** `GET /notifications`, `PATCH /notifications/:notificationId/read`
- **Acceptance criteria:**
  - [ ] Events notify correct recipients: assignment, comment on involved task, task updated/moved where relevant, workspace invitation.
  - [ ] Notification identifies type, resource, time; mark-as-read works; links re-check authorization on open.
  - [ ] No notification for inaccessible resource; creation does not block primary action; deduped per event+recipient.
- **Status:** `[ ]`

##### F-14 — Activity history `PRD 5.13` `P1` `R1` `S7`
- **Flows:** F8, F12
- **Endpoints:** `GET /projects/:projectId/activity?cursor=&limit=`
- **Acceptance criteria:**
  - [ ] Records actor, action, resource, timestamp for: project create/update, member invite/add/remove/role change, task create/delete/field changes, move/reorder, comment add/delete, column changes.
  - [ ] Scoped to workspace/project; human-readable; chronological with cursor pagination; unauthorized users cannot read.
- **Status:** `[ ]`

- **Sprint 7 exit criteria:** comment/activity/notification flows authorized; duplicate events do not duplicate records; no notification leaks.

---

#### Sprint 8 — Dashboard, progress & search
- **Flows:** F11, F12 · **Outcome:** users see accurate, access-filtered work overview and can find work.
- **Depends on:** S7 · **Blocks:** S9.

##### F-15 — Dashboard & project progress `PRD 5.14` `P1` `R1` `S8`
- **Flows:** F12
- **Acceptance criteria:**
  - [ ] Shows accessible workspaces/projects; active tasks, tasks by status, my tasks, overdue, recently updated, recent activity.
  - [ ] Counts from persisted state; refresh on relevant change/reload; empty states guide to create workspace/project.
  - [ ] Progress denominator defined and explained (leaf work items); no double counting (PRD §5.6).
- **Status:** `[ ]`

##### F-16 — Search & filters `PRD 12.2 / §11` `P1` `R1` `S8`
- **Flows:** F11
- **Acceptance criteria:**
  - [ ] Filter/search by status, priority, assignee, due state, team within an accessible project.
  - [ ] Results respect permissions; empty/error states; no cross-workspace leakage.
- **Status:** `[ ]`

- **Sprint 8 exit criteria:** dashboard counts match persisted state and access; search/filter returns only permitted work.

---

#### Sprint 9 — Member & role management refinements
- **Flows:** F2, F3, F13, F9 · **Outcome:** role changes and removal propagate to access and collaboration.
- **Depends on:** S8 · **Blocks:** Release 2.

##### F-17 — Member/role management refinements `PRD 5.2 / 5.3 / 5.5` `P1` `R1` `S9`
- **Flows:** F2, F3, F13, F9
- **Endpoints:** `PATCH /workspaces/:workspaceId/members/:userId`, `DELETE /workspaces/:workspaceId/members/:userId`
- **Acceptance criteria:**
  - [ ] Authorized role change and member removal; member list reflects role/status.
  - [ ] Removed member loses workspace/project/task access and room access on next event; historical records retained.
  - [ ] Team ownership ≠ project access re-verified; assignment eligibility updates immediately.
- **Status:** `[ ]`

- **Sprint 9 exit criteria:** **Release 1 core journey complete** — full P0 path works end-to-end and permission-aware.

---

### Release 2 — Team productivity (P2)

#### Sprint 10 — Subtasks & checklists
- **Flows:** F10 · **Depends on:** S9.

##### F-07 — Subtasks & checklists `PRD 5.6 (part 2)` `P2` `R2` `S10`
- **Flows:** F10
- **Endpoints:** `POST /tasks/:taskId/subtasks` (+ list/edit/move/delete)
- **Acceptance criteria:**
  - [ ] One level of nesting; same project as parent; inherits access boundary; `teamId` required; optional assignee.
  - [ ] Subtask can be assigned to a different eligible Team; cannot move to another project independently.
  - [ ] Parent shows completed/total counts; progress uses leaf work items only; parent not auto-completed silently (suggest only).
  - [ ] Deleting parent uses explicit confirmation and consistent hierarchy policy; unauthorized ID guessing rejected.
- **Status:** `[ ]`

- **Sprint 10 exit criteria:** one-level subtasks persist with correct Team; parent progress accurate; no duplicate counting.

---

#### Sprint 11 — Mentions & richer notifications
- **Flows:** F8 · **Depends on:** S10.

##### F-19 — Mentions `PRD 12.3 / 18-R2` `P2` `R2` `S11`
- **Acceptance criteria:**
  - [ ] Mention syntax in comments/descriptions resolves only to eligible project members.
  - [ ] Creates notification for mentioned user only if they can access the resource; deduped; no private identifiers leaked.
- **Status:** `[ ]`

- **Sprint 11 exit criteria:** mentions notify correct authorized recipients; no leak to non-members.

---

#### Sprint 12 — Attachments, due dates & calendar
- **Flows:** F10, F12 · **Depends on:** S11.

##### F-20 — File attachments `PRD 12.3 / 18-R2` `P2` `R2` `S12`
- **Acceptance criteria:**
  - [ ] Validate size/type/extension; store outside public paths; authorize download by resource access; no untrusted execution.
- **Status:** `[ ]`

##### F-21 — Due-date reminders `PRD 12.3 / 18-R2` `P2` `R2` `S12`
- **Acceptance criteria:**
  - [ ] Due dates on tasks/subtasks; reminders scheduled via background worker; deduped; respect access; no reminder for inaccessible resource.
- **Status:** `[ ]`

##### F-22 — Calendar & timeline views `PRD 18-R2/3` `P2` `R2` `S12`
- **Acceptance criteria:**
  - [ ] Calendar view of tasks by due date; respects project/team filters and access; no private task data in view payload.
- **Status:** `[ ]`

- **Sprint 12 exit criteria:** uploads validated and authorized; reminders reliable; calendar access-filtered.

---

#### Sprint 13 — Saved views & advanced filters
- **Flows:** F11 · **Depends on:** S12.

##### F-23 — Saved views & advanced filters `PRD 18-R2` `P2` `R2` `S13`
- **Acceptance criteria:**
  - [ ] Composable filters (status/priority/assignee/team/due) saved per user and scoped to accessible project.
  - [ ] Invalid/inaccessible saved view rejected; no cross-user/cross-workspace leakage.
- **Status:** `[ ]`

- **Sprint 13 exit criteria:** **Release 2 complete** — saved views work and remain access-scoped.

---

### Release 3 — Project planning (P2)

#### Sprint 14 — Sprint planning & backlog
- **Flows:** F11 · **Depends on:** S13.

##### F-24 — Sprint planning & backlog `PRD 12.3 / 18-R3` `P2` `R3` `S14`
- **Acceptance criteria:**
  - [ ] Backlog items and sprints scoped to project; ordering persists; move in/out of sprint respects permissions.
  - [ ] Sprint state changes recorded in activity; no cross-project access.
- **Status:** `[ ]`

- **Sprint 14 exit criteria:** backlog/sprint CRUD works with persisted ordering and access checks.

---

#### Sprint 15 — Timeline / Gantt, milestones & dependencies
- **Flows:** F12 · **Depends on:** S14.

##### F-25 — Timeline/Gantt, milestones & dependencies `PRD 18-R3` `P2` `R3` `S15`
- **Acceptance criteria:**
  - [ ] Timeline renders from persisted dates; milestones/dependencies validated (no cycles); edits authorized.
  - [ ] View payload contains only accessible work items.
- **Status:** `[ ]`

- **Sprint 15 exit criteria:** timeline reflects persisted data; dependency validation prevents invalid cycles.

---

#### Sprint 16 — Workload, capacity & advanced reporting
- **Flows:** F12 · **Depends on:** S15.

##### F-26 — Workload, capacity & advanced reporting `PRD 18-R3` `P2` `R3` `S16`
- **Acceptance criteria:**
  - [ ] Reports computed from leaf work items; denominator/timing explained; team workload counts each item once.
  - [ ] Access-filtered; no private data in exports.
- **Status:** `[ ]`

- **Sprint 16 exit criteria:** **Release 3 complete** — reports accurate and scoped.

---

### Release 4 — Extensibility (P2)

#### Sprint 17 — Custom workflows & configurable permissions
- **Flows:** F4, F9 · **Depends on:** S16.

##### F-18 — Multiple boards & custom workflows `PRD 12.3 / 18-R4` `P2` `R4` `S17`
- **Acceptance criteria:**
  - [ ] Additional boards and custom statuses/config validated; primary board and default columns remain valid; access unchanged.
- **Status:** `[ ]`

##### F-27 — Configurable permissions `PRD 12.3 / 18-R4` `P2` `R4` `S17`
- **Acceptance criteria:**
  - [ ] Custom roles validated against allow-list; cannot grant access to resources outside workspace/project; defaults preserved.
- **Status:** `[ ]`

- **Sprint 17 exit criteria:** customizations validated; no default regression or privilege escalation.

---

#### Sprint 18 — Integrations, API, audit & deferred P2
- **Flows:** F12 · **Depends on:** S17.

##### F-28 — Integrations, import/export, public API & webhooks `PRD 18-R4` `P2` `R4` `S18`
- **Acceptance criteria:**
  - [ ] API keys/webhooks scoped and revocable; rate-limited; payloads contain only authorized data; imports validated.
- **Status:** `[ ]`

##### F-29 — Workspace audit & governance `PRD 12.3 / 18-R4` `P2` `R4` `S18`
- **Acceptance criteria:**
  - [ ] Audit export scoped to workspace; redacts secrets/PII per policy; access-restricted.
- **Status:** `[ ]`

##### F-30 — Recurring tasks `PRD 12.3` `P2` `R4` `S18`
- **Acceptance criteria:**
  - [ ] Recurrence generates tasks within same project/Team context; no duplicate generations; access preserved.
- **Status:** `[ ]`

- **Sprint 18 exit criteria:** **Full roadmap complete** — external access gated and audited; no default-behavior regressions.

---

## 6. Cross-cutting checklist (every sprint, every feature)

- [ ] AuthN + server-side authZ on every endpoint and socket join.
- [ ] All input validated with Zod; parameterized queries; no string-built queries.
- [ ] No secrets/tokens/private data in logs, errors, or realtime events; generic user-facing errors.
- [ ] Mutations atomic where required; `expectedVersion` conflict handling (409) where applicable.
- [ ] Realtime events emitted only after persistence; dedupe by `eventId`.
- [ ] UI covers loading / empty / error / denied / reconnecting / conflict / success states.
- [ ] Keyboard/focus/labels/contrast and accessible drag-and-drop fallback (WCAG 2.2 AA — see [`ACCESSIBILITY.md`](./ACCESSIBILITY.md)).
- [ ] Tests for the core journey and permission-denial cases (see [`TESTING_STRATEGY.md`](./TESTING_STRATEGY.md)).

## 7. Definition of done

- **Feature:** all acceptance checkboxes `[x]`, status `[x]`, tests pass, code reviewed.
- **Flow:** all mapped features `[x]`; the flow is demonstrable end-to-end in a browser.
- **Sprint:** all features `[x]` + exit criteria pass + no critical defect.
- **Release:** all sprints in that release closed; docs updated (`README.md`, linked docs).
- **MVP:** P0 journey works on desktop/mobile widths with server-enforced permissions and confirmed realtime sync.

## 8. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Scope creep past P0 | Enforce PRD §12.4 scope rule; defer P1/P2 sprints explicitly. |
| Realtime inconsistency | Persist-first, `eventId`/`version`, reconnect refetch + reconcile. |
| Permission leaks | Centralized server checks, S6 hardening sprint, negative tests. |
| DnD complexity | Simple position strategy + keyboard fallback. |
| Team invariant violations | Enforce `teamId` at API + DB; last-active-Team protection in F-05. |
| Auth/session bugs | Persisted refresh sessions, rotation, revocation tests. |
| Partial project bootstrap | Atomic/recoverable init in F-04; never expose misleading project. |

## 9. Change log

| Date | Change | Author |
|---|---|---|
| 2026-11-22 | Initial flow-wise, feature-wise sprint plan created from PRD P0–P2 / Releases 1–4. | — |

<!-- When a feature is blocked, add: `F-XX [!] blocked by <reason> — <date>`. When status changes, update the feature's Status line and the change log. -->
