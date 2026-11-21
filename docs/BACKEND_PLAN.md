# Vynzo Backend Plan

## Current State

- Fastify 5 + TS ESM + Mongoose 7.
- Existing routes: `/ping`, `/health`, `/jwt_user/*`, `/users/*`, `/roles/*`.
- Generic REST controller/helper pattern exists; domain modules for workspace/project/board/task/collaboration not implemented.
- No Zod validation, no centralized authZ, no Socket.IO, no OpenAPI export, no tests.

## Target Architecture

Modular monolith. REST is authoritative; Socket.IO emits confirmed events; MongoDB is source of truth.

```text
backend/src/
  app/                    # fastify build, plugins, hooks
  config/
  modules/
    identity/             # users, auth, sessions
    workspace/            # workspaces, memberships, invitations
    project/              # projects, project memberships
    group/                # groups, project-group assoc (post-P0 increment)
    board/                # boards, columns
    task/                 # tasks, moves, ordering, subtasks later
    collaboration/        # comments, activity
    notification/         # notifications
  shared/
    auth/
    errors/
    validation/
    permissions/
    realtime/
    utils/
  infrastructure/
    db/
    realtime/
    queue/                # later
    email/                # later
  workers/                # later
  server.ts
```

## Domain Model (MVP + planned)

| Entity | Key fields | Notes |
|---|---|---|
| User | email(unique), name, passwordHash, avatar?, status, timestamps | No plain password |
| Session/RefreshToken | userId, tokenHash, expiresAt, revokedAt, rotatedFrom?, userAgent/ip? | Persisted revocable sessions |
| Workspace | name, description?, ownerId, status | Tenant boundary |
| WorkspaceMembership | workspaceId, userId, role, status | Owner/Admin/Member/Viewer scope |
| Invitation | workspaceId, email, role, tokenHash, expiresAt, revokedAt, acceptedAt, invitedBy | Single-use, non-guessable |
| Project | workspaceId, name, description?, status, visibility, dates | Belongs to one workspace; must have >=1 active Team |
| ProjectMembership | projectId, userId, role, status | Project access boundary |
| Team | workspaceId, name, description?, status | P0/Core; every project has >=1 |
| TeamMembership | teamId, userId, role | Team Lead/Member |
| ProjectTeam | projectId, teamId | Unique pair; same workspace |
| Board | projectId, name, type | One primary board MVP |
| Column | boardId, name, position | Stable ordering |
| Task | projectId, boardId, columnId, **teamId required**, title, description?, priority?, assigneeId?, reporterId, dueDate?, labels[], position, version, parentTaskId?, timestamps, deletedAt? | Team required; version for conflicts |
| Comment | taskId, authorId, body, timestamps, deletedAt? | P1 |
| Activity | workspaceId, projectId?, actorId, action, resourceType, resourceId, metadata, timestamp | Immutable append |
| Notification | userId, type, resourceType, resourceId, payload, readAt, createdAt | Recipient-only |

## API Design (v1 REST)

Response envelope: `{ data, meta? }` or `{ error: { code, message, details? } }`.

### Auth
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

### Workspaces/Invitations
- `POST /api/v1/workspaces`
- `GET /api/v1/workspaces`
- `GET /api/v1/workspaces/:id`
- `PATCH /api/v1/workspaces/:id`
- `GET /api/v1/workspaces/:id/members`
- `PATCH /api/v1/workspaces/:id/members/:userId`
- `DELETE /api/v1/workspaces/:id/members/:userId`
- `POST /api/v1/workspaces/:id/invitations`
- `GET /api/v1/invitations/:token`
- `POST /api/v1/invitations/:token/accept`
- `POST /api/v1/invitations/:id/revoke`

### Projects/Board/Tasks
- `POST /api/v1/workspaces/:workspaceId/projects` (includes initial Team)
- `GET /api/v1/workspaces/:workspaceId/projects`
- `GET /api/v1/projects/:id`
- `GET /api/v1/projects/:id/board`
- `POST/GET /api/v1/projects/:id/teams`
- `POST /api/v1/projects/:id/columns`
- `PATCH /api/v1/columns/:id`
- `PATCH /api/v1/columns/:id/reorder`
- `DELETE /api/v1/columns/:id`
- `POST /api/v1/projects/:id/tasks` (`teamId` required)
- `GET /api/v1/tasks/:id`
- `PATCH /api/v1/tasks/:id` (`teamId` required)
- `PATCH /api/v1/tasks/:id/move` (requires `expectedVersion`)
- `DELETE /api/v1/tasks/:id`

### P1/Release 2
- `GET/POST /api/v1/tasks/:id/comments`
- `GET /api/v1/projects/:id/activity`
- `GET/PATCH /api/v1/notifications...`
- Teams: workspace/project team CRUD, team membership, team filters (team required already in P0).
- Subtasks: `POST /api/v1/tasks/:id/subtasks` (`teamId` required, Release 2).

## Auth & Session

- Passwords: bcryptjs with secure cost.
- Access token: short-lived JWT via `@fastify/jwt`.
- Refresh: persisted session record, hash token at rest, HTTP-only SameSite cookie, rotate on refresh, revoke on logout/reuse detection.
- Every protected request resolves user + active session state.

## Authorization

Central policy function per action:

1. Identify actor.
2. Load resource context (workspace/project/group/task).
3. Verify active workspace membership.
4. Verify project access/role where applicable.
5. Check action permission matrix.
6. Deny by default.

Enforce in service layer + route hooks; never UI-only. Recheck on Socket.IO join and sensitive events.

## Realtime (Socket.IO)

- Auth on handshake.
- Rooms: `user:{id}`, `workspace:{id}`, `project:{id}`, `board:{id}`.
- Client sends command via REST; server emits confirmed events after persist.
- Event envelope: `{ eventId, type, resourceId, projectId, boardId, actorId, version, occurredAt, payload }`.
- Events: `task.created/updated/deleted/moved`, `column.*`, `comment.created`, `membership.changed`.
- Reconnect: client refetches board snapshot; dedupe by eventId.

## Validation & Errors

- Zod schemas for body/params/query; `fastify-type-provider-zod`.
- Standard errors: 400 validation, 401 unauth, 403 forbidden, 404 not found, 409 conflict, 422 domain validation, 429 rate limit.
- No stack traces/private data in responses.

## Data Integrity

- Indexes: unique email, workspace membership (workspaceId,userId), project membership, invitation tokenHash active, boardId+column position, columnId+task position, projectId+status+assignee+dueDate.
- Atomic multi-doc ops: MongoDB transactions where required (project+board+columns bootstrap, task move+activity+outbox if used).
- Soft delete/archive policy explicit for projects/tasks/comments.
- Optimistic concurrency: task `version` checked on mutating updates/moves.

## Observability & Security

- Pino structured logs with request/correlation id; redact secrets/tokens.
- `@fastify/helmet`, `@fastify/cors`, `@fastify/rate-limit` on auth/sensitive endpoints.
- Health endpoint includes DB connectivity check.

## Testing

| Level | Tool | Focus |
|---|---|---|
| Unit | Vitest | Permission rules, ordering, conflict/version, progress calculations |
| Integration | Fastify inject + Vitest | Auth, RBAC, CRUD, validation, 401/403/404/409 |
| Realtime | Socket.IO client in tests | Room auth, event emission after persist, reconnect/dedupe |
| E2E support | Seed fixtures | Two users, shared board, membership revocation |

## Implementation Phases

1. **Foundation**: app/plugins, env validation, error handler, logger, Zod, auth/session.
2. **P0 domain**: workspaces, memberships, invitations, projects, initial team/project-team association, boards/columns, tasks/moves with required `teamId`.
3. **P0 realtime**: Socket.IO auth/rooms, confirmed events, conflict handling.
4. **P1**: comments, activity, notifications, team management UI/endpoints.
5. **Release 2**: subtasks (team required), team progress, attachments, reminders, queues/email.
