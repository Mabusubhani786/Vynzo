# Vynzo API Contract (Draft)

Base: `/api/v1`. REST authoritative. JSON request/response. Auth via Bearer access token; refresh via HTTP-only cookie.

## Conventions

- Success: `{ "data": ..., "meta": { ... } }`
- Error: `{ "error": { "code": "validation_error", "message": "...", "details": [] } }`
- IDs: opaque strings. Timestamps: ISO 8601.
- Pagination: cursor-based for lists/activity/notifications (`?cursor=&limit=`).
- Mutations that can conflict accept `expectedVersion`.
- **Team required:** project creation requires initial Team; task create/update requires `teamId`.

## Auth

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Login, issue access + refresh session |
| POST | `/auth/refresh` | Rotate refresh, issue new access |
| POST | `/auth/logout` | Revoke refresh session |
| GET | `/auth/me` | Current user/profile |

## Workspaces / Members / Invitations

| Method | Path | Purpose |
|---|---|---|
| POST | `/workspaces` | Create workspace (creator owner) |
| GET | `/workspaces` | List my workspaces |
| GET | `/workspaces/:workspaceId` | Workspace detail |
| PATCH | `/workspaces/:workspaceId` | Update workspace |
| GET | `/workspaces/:workspaceId/members` | List members |
| PATCH | `/workspaces/:workspaceId/members/:userId` | Change role |
| DELETE | `/workspaces/:workspaceId/members/:userId` | Remove member |
| POST | `/workspaces/:workspaceId/invitations` | Create invitation |
| GET | `/invitations/:token` | Validate invitation |
| POST | `/invitations/:token/accept` | Accept invitation |
| POST | `/invitations/:invitationId/revoke` | Revoke invitation |

## Projects / Board / Columns / Tasks

| Method | Path | Purpose |
|---|---|---|
| POST | `/workspaces/:workspaceId/projects` | Create project + initial Team + default board/columns |
| GET | `/workspaces/:workspaceId/projects` | List projects |
| GET | `/projects/:projectId` | Project detail/overview |
| GET | `/projects/:projectId/board` | Board snapshot (columns+tasks+teams) |
| POST | `/projects/:projectId/teams` | Associate/create Team for project |
| GET | `/projects/:projectId/teams` | List project teams |
| POST | `/projects/:projectId/columns` | Create column |
| PATCH | `/columns/:columnId` | Rename/update column |
| PATCH | `/columns/:columnId/reorder` | Reorder column |
| DELETE | `/columns/:columnId` | Delete column (requires task disposition) |
| POST | `/projects/:projectId/tasks` | Create task (**teamId required**) |
| GET | `/tasks/:taskId` | Task detail |
| PATCH | `/tasks/:taskId` | Update task (**teamId required**, expectedVersion) |
| PATCH | `/tasks/:taskId/move` | Move/reorder (columnId, position, expectedVersion) |
| DELETE | `/tasks/:taskId` | Delete/archive task |

## P1 / Release 2

| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/tasks/:taskId/comments` | List/create comments |
| GET | `/projects/:projectId/activity` | Activity feed |
| GET | `/notifications` | My notifications |
| PATCH | `/notifications/:notificationId/read` | Mark read |
| POST/GET/PATCH | `/workspaces/:workspaceId/teams` | Team management |
| POST/DELETE | `/teams/:teamId/members` | Team membership |
| POST | `/tasks/:taskId/subtasks` | Create subtask (**teamId required**, Release 2) |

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
