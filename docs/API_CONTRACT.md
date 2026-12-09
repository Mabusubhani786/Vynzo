# Vynzo API Contract (Draft)

Base: `/api/v1`. REST authoritative. JSON request/response. Auth via Bearer access token; refresh via HTTP-only cookie.

## Conventions

JSON responses use the envelope defined in `backend/src/shared/utils/response.ts`. File and CSV downloads use their own content types. The matching Zod schemas generate the OpenAPI contract, and `npm run openapi:check` detects contract drift.

### Success — `{ data, message?, meta? }`

`data` is always present (use `null` for acknowledgement-only responses). `message` and `meta` are optional and omitted when empty.

```json
{ "data": { "id": "abc-123", "email": "alice@example.com" }, "message": "Account created" }
```

```json
{ "data": null, "message": "Signed out successfully" }
```

`meta` carries pagination and/or a correlation id:

```json
{
  "data": [ { "id": "task_1" } ],
  "message": "Fetched",
  "meta": {
    "requestId": "req_123",
    "pagination": { "page": 2, "perPage": 20, "total": 45, "totalPages": 3, "hasNext": true }
  }
}
```

### Error — `{ error: { code, message, details? } }`

`details` is omitted unless field-level or domain detail is useful. Messages are generic; never return stack traces, secrets, or private data.

```json
{
  "error": {
    "code": "validation_error",
    "message": "Validation failed",
    "details": [ { "field": "email", "message": "Invalid email" } ]
  }
}
```

Standard codes: `bad_request`, `unauthorized`, `forbidden`, `not_found`, `conflict`, `validation_error`, `rate_limited`, `unavailable`, `internal_error`.

### Formatter helpers

| Helper | Response | Use |
|---|---|---|
| `ok(data, options?)` | `{ data, message?, meta? }` | Normal success |
| `created(data, options?)` | success + `"Created successfully"` default message | `201` responses |
| `message(text, options?)` | `{ data: null, message: text }` | Acknowledgement-only responses |
| `paginated(data, pagination, options?)` | success + `meta.pagination` | List endpoints |
| `fail(code, message, details?)` | `{ error: ... }` | All error paths (used by the global handler) |

- IDs: opaque strings. Timestamps: ISO 8601.
- Activity and notifications accept an optional `before` cursor. Notifications retain the array response and provide an older-page URL in the HTTP `Link` header when more records may be available. Permission filtering can leave a page empty while that link is present.
- The API returns a server-generated `X-Request-Id` header for log correlation. Browser clients can read both `X-Request-Id` and `Link` through CORS.
- Versioned task mutations accept `expected_version`.
- Project creation requires an initial team. Task and subtask creation require `team_id`. Task patches can change `team_id`.
- Generated contract snapshot: [`docs/openapi/openapi.json`](./openapi/openapi.json).

## Auth

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Public sign-in with email and password. Issues an access token and a refresh cookie. |
| POST | `/auth/refresh` | Rotate refresh, issue new access |
| POST | `/auth/logout` | Revoke refresh session |
| GET | `/auth/me` | Current member profile |

## Workspaces / Members / Invitations

| Method | Path | Purpose |
|---|---|---|
| POST | `/workspaces` | Create workspace (creator owner) |
| GET | `/workspaces` | List my workspaces |
| GET | `/workspaces/:workspaceId` | Workspace detail |
| PATCH | `/workspaces/:workspaceId` | Update workspace |
| GET | `/workspaces/:workspaceId/members` | List members |
| GET | `/workspaces/:workspaceId/invitation-roles` | List active roles that workspace owners and admins can assign by invitation |
| PATCH | `/workspaces/:workspaceId/members/:memberId` | Change role |
| DELETE | `/workspaces/:workspaceId/members/:memberId` | Remove member |
| POST | `/workspaces/:workspaceId/invitations` | Create invitation |
| GET | `/workspaces/:workspaceId/invitations` | List invitations |
| GET | `/invitations/:token` | Validate invitation |
| POST | `/invitations/:token/accept` | Accept invitation |
| POST | `/invitations/:token/activate` | Activate a pending account and join |
| POST | `/workspaces/:workspaceId/invitations/:invitationId/resend` | Resend invitation |
| POST | `/workspaces/:workspaceId/invitations/:invitationId/revoke` | Revoke invitation |

Invitation routes apply `RATE_LIMIT_MAX` per IP and route in a one-minute window. HTTP 429 includes `Retry-After` and the `rate_limited` error code.

## Projects / Board / Columns / Tasks

| Method | Path | Purpose |
|---|---|---|
| POST | `/workspaces/:workspaceId/projects` | Create project + initial Team + default board/columns |
| GET | `/workspaces/:workspaceId/projects` | List projects |
| GET | `/projects/:projectId` | Project detail |
| GET | `/projects/:projectId/overview` | Project counts, leaf completion, overdue and recent tasks, and activity preview |
| GET | `/projects/:projectId/board` | Board snapshot (columns+tasks+teams) |
| POST | `/projects/:projectId/teams` | Associate/create Team for project |
| GET | `/projects/:projectId/teams` | List project teams |
| POST | `/projects/:projectId/columns` | Create column |
| PATCH | `/columns/:columnId` | Rename/update column |
| PATCH | `/columns/:columnId/reorder` | Reorder column |
| DELETE | `/columns/:columnId` | Delete column (requires task disposition) |
| POST | `/projects/:projectId/tasks` | Create task with required `team_id` |
| GET | `/tasks/:taskId` | Task detail |
| PATCH | `/tasks/:taskId` | Update task with `expected_version` |
| PATCH | `/tasks/:taskId/move` | Move or reorder with `column_id`, `position`, and `expected_version` |
| DELETE | `/tasks/:taskId` | Delete/archive task |

## P1 / Release 2

| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/tasks/:taskId/comments` | List or create comments. Create requires project write access. |
| GET | `/projects/:projectId/activity` | Activity feed |
| GET | `/notifications?before=<id>` | My notifications, newest first. Follow `Link` for older records. |
| PATCH | `/notifications/:notificationId/read` | Mark read |
| POST/GET | `/workspaces/:workspaceId/teams` | Create and list teams |
| PATCH/DELETE | `/teams/:teamId` | Update or archive a team |
| GET | `/workspaces/:workspaceId/teams/:teamId/work` | Scoped team work with cursor history |
| POST | `/teams/:teamId/members` | Add a team member |
| DELETE | `/teams/:teamId/members/:memberId` | Remove a team member |
| POST | `/tasks/:taskId/subtasks` | Create subtask with required `team_id` |

## Realtime Events (Socket.IO)

Room join requires server authZ. Events emitted only after persistence.

```json
{
  "eventId": "uuid",
  "type": "task.moved",
  "resourceId": "task_123",
  "projectId": "proj_123",
  "boardId": "board_123",
  "actorId": "user_123",
  "version": 4,
  "occurredAt": "2026-05-23T12:00:00Z",
  "payload": { "columnId": "col_2", "position": 1200 }
}
```

Event types: `task.created`, `task.updated`, `task.moved`, `task.deleted`, `column.created`, `column.updated`, `column.reordered`, `column.deleted`, `comment.created`, `membership.changed`.

Workspace role changes also trigger `project:access-changed` with no payload for affected sockets that retain project access. Clients refetch their scoped project data and controls. Sockets that lose access are disconnected.

## Error Codes

| HTTP | Code | When |
|---|---|---|
| 400 | `bad_request` | Malformed request |
| 401 | `unauthorized` | Missing/invalid/expired auth |
| 403 | `forbidden` | Authenticated but not allowed |
| 404 | `not_found` | Missing or inaccessible resource |
| 409 | `conflict` | Version conflict/duplicate active invite/state conflict |
| 422 | `validation_error` | Invalid domain/input |
| 429 | `rate_limited` | Too many requests |
