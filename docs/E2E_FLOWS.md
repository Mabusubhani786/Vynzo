# Vynzo E2E Flows

Source: `PRD/Vynzo_PRD.md`, `PRD/Vynzo_Technology_Stack.md`. Scope: P0 core journey first; **every project must have at least one Team, and every task must belong to a Team**; one-level subtasks Release 2.

## Flow Map

```mermaid
flowchart LR
  A[Sign Up/Sign In] --> B[Workspace]
  B --> C[Invite/Member]
  B --> D[Project + Initial Team]
  D --> E[Board]
  E --> F[Task CRUD - Team Required]
  F --> G[Drag/Reorder]
  G --> H[Realtime Sync]
  F --> I[Comments/Activity]
  E --> J[Progress/Notifications]
  D --> K[Team Management]
```

## F1. Registration and First Workspace (P0)

| Step | Actor | UI | API | System | Success | Failure/Edge |
|---|---|---|---|---|---|---|
| 1 | New user opens app | Auth landing/sign-up | - | Route guard redirects unauthenticated user | Sign-up form shown | Expired session -> sign-in |
| 2 | Submits account | Form validation | `POST /api/v1/auth/register` | Validate input, hash password, create user | Account created | Duplicate email, weak/invalid input -> field errors |
| 3 | Session established | Redirect | `POST /api/v1/auth/login` or register returns session | Issue short-lived access token + refresh session | Authenticated | Invalid credentials -> generic error |
| 4 | Create workspace | Onboarding modal/page | `POST /api/v1/workspaces` | Create workspace + owner membership atomically | Workspace dashboard | Validation failure preserves form |
| 5 | Enter dashboard | Dashboard empty state | `GET /api/v1/workspaces/:id/dashboard` | Authorize membership | Clear CTA: create project | No workspace -> onboarding/create/join state |

**Postcondition:** user owns a workspace and has active session.

## F2. Sign In and Resume (P0)

1. User submits credentials -> `POST /api/v1/auth/login`.
2. Server validates credentials, creates persisted refresh session, returns access token; refresh token in HTTP-only SameSite cookie.
3. Client loads workspaces -> `GET /api/v1/workspaces`.
4. If one workspace, open directly; if many, show switcher.
5. Access token expires -> client calls `POST /api/v1/auth/refresh`; rotate refresh token; reuse detection revokes session family.
6. Sign out -> `POST /api/v1/auth/logout`; revoke refresh session; clear client cache.

**Edges:** invalid credentials generic; revoked member cannot access old workspace; stale tab gets 401/403 and safe redirect.

## F3. Workspace Invitation (P0)

1. Owner/Admin opens Members -> `GET /api/v1/workspaces/:id/members`.
2. Invites email+role -> `POST /api/v1/workspaces/:id/invitations`.
3. Server checks permission, prevents duplicate active invite, creates non-guessable single-use token with expiry.
4. Delivery: configured email provider or safe dev invitation-link flow (no token in logs/analytics).
5. Invitee opens link -> `GET /api/v1/invitations/:token` validates token state.
6. Invitee authenticates/registers with intended identity -> `POST /api/v1/invitations/:token/accept`.
7. Server creates membership, marks invitation used, records activity, notifies inviter/invitee.

**Edges:** expired/revoked/used/invalid token -> safe unavailable state; existing active member -> conflict; revoked before accept -> cannot join.

## F4. Project, Initial Team, and Board Bootstrap (P0)

1. Authorized user creates project with initial Team name or existing eligible Team -> `POST /api/v1/workspaces/:id/projects`.
2. Server validates name/access/team, creates project, project-team association/initial team, primary board, default columns (`To Do`, `In Progress`, `Review`, `Done`) in one atomic/recoverable operation.
3. Creator gets project management access.
4. Client navigates to board -> `GET /api/v1/projects/:id/board`.
5. Board renders columns, tasks, team filter/context, empty states, connection status.

**Edges:** missing name/team 422; invalid team 422/403; unauthorized 403; partial init must not leave misleading project - use transaction/recoverable init state.

## F5. Task Create/Edit/Assign (P0)

1. User adds task in column -> `POST /api/v1/projects/:id/tasks`.
2. Server validates title, required Team eligibility/association, project/column scope, assignee eligibility, permissions.
3. Persist task with required `teamId`, reporter, timestamps, version=1, position.
4. Record activity; create notification if assignee set.
5. Emit confirmed `task.created` to authorized board room.
6. Edit -> `PATCH /api/v1/tasks/:id` with expected version; Team remains required; server increments version on success.

**Edges:** missing/invalid Team 422; assignee not eligible 422/403; stale version 409 conflict -> client refetches/reconciles; unauthorized direct ID access 403/404-safe.

## F6. Drag, Drop, Reorder (P0)

```mermaid
sequenceDiagram
  participant U as User
  participant C as Client
  participant A as REST API
  participant D as MongoDB
  participant S as Socket.IO
  participant O as Other Clients
  U->>C: Drag task
  C->>C: Optimistic preview
  C->>A: PATCH /tasks/:id/move {columnId, position, version}
  A->>A: AuthZ + validate destination + version check
  A->>D: Persist move + activity atomically
  D-->>A: Confirmed
  A->>S: Emit task.moved
  S-->>C: Confirmed event
  S-->>O: Confirmed event
  A-->>C: 200 task
  C->>C: Reconcile/rollback on failure
```

**Edges:** deleted destination column -> 409/404, refetch board; concurrent move -> version conflict; failed persist never broadcasts success.

## F7. Realtime Collaboration (P0)

1. User A/B open same board; client connects Socket.IO with auth token.
2. Server verifies workspace/project access before joining `board:{boardId}`.
3. Mutations persist via REST; server emits confirmed events only after commit.
4. Events carry `eventId`, `type`, `resourceId`, `version`, `actorId`, `timestamp`.
5. Client dedupes by `eventId`; stale/duplicate ignored.
6. Disconnect -> UI shows reconnecting; on reconnect refetch board snapshot and reconcile.

**Edges:** removed member loses room access immediately/on next event; unauthorized join denied; private data never crosses workspace/project boundary.

## F8. Comments, Activity, Notifications (P1)

- Comment create: `POST /api/v1/tasks/:id/comments`, authorize task access, persist, emit `comment.created`, notify relevant participants.
- Activity: append immutable records for important mutations; list via `GET /api/v1/projects/:id/activity?cursor=`.
- Notifications: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`; links re-check authorization on open.

**Edges:** empty comment 422; no notification for inaccessible resource; duplicate event processing must not duplicate notification.

## F9. Team Management (P0/Core)

1. Project is created with at least one Team (F4); Admin/PM can create additional teams -> `POST /api/v1/workspaces/:id/teams`.
2. Adds eligible members -> `POST /api/v1/teams/:id/members`.
3. Associates team to project -> `POST /api/v1/projects/:id/teams`.
4. Task create/edit requires `teamId` and allows optional `assigneeId`.
5. Server validates: team belongs to workspace, associated to project, active; assignee eligible for project and policy.
6. Board/list can filter by team; team view shows assigned tasks and progress denominator.

**Edges:** team membership != project access; cannot remove/archive last active project team while project is active without replacement; removed team member loses future assignment eligibility; historical records remain.

## F10. Subtasks (Release 2)

1. Authorized user creates subtask under parent -> `POST /api/v1/tasks/:id/subtasks`.
2. Server enforces same project/board context, one-level depth, required eligible Team, and eligible assignee.
3. Parent shows completed/total subtasks; no silent auto-complete of parent.
4. Team progress counts assigned leaf work items only; parent/context shown separately.

## Cross-Cutting E2E States

| State | UI behavior | System behavior |
|---|---|---|
| Loading | Skeleton/spinner, no layout jump | Bounded queries, cached by TanStack Query |
| Empty | Explain why empty + next CTA | No fake data |
| Error | Human message + retry | Structured log, no sensitive leak |
| Unauthorized | Safe denied/not-found | Server 403/404, no resource leak |
| Offline/Reconnecting | Visible status banner | Socket reconnect + refetch reconcile |
| Conflict | "Updated elsewhere, refreshed" | 409 version conflict, authoritative reload |
| Success | Toast/inline confirmation | Persisted before success event |
