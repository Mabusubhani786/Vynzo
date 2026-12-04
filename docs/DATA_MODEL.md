# Vynzo Data Model

Source: `PRD/Vynzo_PRD.md` sections 5,7,8 and `PRD/Vynzo_Technology_Stack.md`. MongoDB + Mongoose; modular monolith.

## Entity Overview

```mermaid
erDiagram
  User ||--o{ Session : has
  User ||--o{ WorkspaceMembership : joins
  Workspace ||--o{ WorkspaceMembership : has
  Workspace ||--o{ Project : contains
  Workspace ||--o{ Team : contains
  Workspace ||--o{ Invitation : has
  Project ||--o{ ProjectMembership : has
  Project ||--o{ ProjectTeam : requires
  Team ||--o{ ProjectTeam : associated
  Team ||--o{ TeamMembership : has
  User ||--o{ TeamMembership : joins
  Project ||--|| Board : has_primary
  Board ||--o{ Column : has
  Column ||--o{ Task : contains
  Project ||--o{ Task : contains
  Team ||--o{ Task : owns_required
  User ||--o{ Task : assigned_optional
  Task ||--o{ Comment : has
  Task ||--o{ Task : subtasks
  Task ||--o{ Activity : generates
  User ||--o{ Notification : receives
```

## Core Entities (MVP + planned)

### User
- `_id`, `email` (unique, normalized), `name`, `passwordHash`, `avatarUrl?`, `status`, `createdAt`, `updatedAt`.
- Never store plain password; never return passwordHash.

### Session / RefreshToken
- `_id`, `userId`, `tokenHash`, `expiresAt`, `revokedAt?`, `rotatedFrom?`, `userAgent?`, `ip?`, `createdAt`.
- Index: `userId`, `tokenHash`, `expiresAt`. Hash token at rest.

### Workspace
- `_id`, `name`, `description?`, `ownerId`, `status`, `createdAt`, `updatedAt`.
- Index: `ownerId`.

### WorkspaceMembership
- `_id`, `workspaceId`, `userId`, `role` (`owner|admin|member|viewer`), `status` (`active|removed`), `createdAt`, `updatedAt`.
- Unique index: `(workspaceId, userId)`.

### Invitation
- `_id`, `workspaceId`, `email`, `role`, `tokenHash`, `expiresAt`, `revokedAt?`, `acceptedAt?`, `invitedBy`, `createdAt`.
- Index: `tokenHash`, `(workspaceId,email,status)` for active duplicate prevention.

### Project
- `_id`, `workspaceId`, `name`, `description?`, `status` (`active|archived`), `visibility?`, `startDate?`, `targetDate?`, `createdBy`, `createdAt`, `updatedAt`.
- Index: `(workspaceId,status)`.
- **Rule:** project must have at least one active Team (enforced via ProjectTeam/creation transaction).

### ProjectMembership
- `_id`, `projectId`, `userId`, `role`, `status`, `createdAt`.
- Unique index: `(projectId, userId)`.

### Board
- `_id`, `projectId`, `name`, `type` (`primary`), `createdAt`.
- Index: `projectId` unique for primary MVP.

### Column
- `_id`, `boardId`, `projectId`, `name`, `position` (number/string rank), `createdAt`, `updatedAt`.
- Index: `(boardId, position)`.

### Task
- `_id`, `projectId`, `boardId`, `columnId`, `teamId` (**required**), `title`, `description?`, `priority?` (`low|medium|high|critical`), `assigneeId?`, `reporterId`, `dueDate?`, `labels[]`, `position`, `version` (int), `parentTaskId?` (Release 2), `status?`, `deletedAt?`, `createdAt`, `updatedAt`.
- Index: `(columnId, position)`, `(projectId, teamId)`, `(projectId, assigneeId)`, `(projectId, dueDate)`, `(parentTaskId)`.
- **Rule:** `teamId` required; Team must be active and associated with project.

### Comment (P1)
- `_id`, `taskId`, `projectId`, `authorId`, `body`, `deletedAt?`, `createdAt`, `updatedAt`.
- Index: `(taskId, createdAt)`.

### Activity
- `_id`, `workspaceId`, `projectId?`, `boardId?`, `taskId?`, `actorId`, `action`, `resourceType`, `resourceId`, `metadata`, `createdAt`.
- Immutable append. Index: `(projectId, createdAt desc)`, `(taskId, createdAt)`.

### Notification (P1)
- `_id`, `userId`, `type`, `resourceType`, `resourceId`, `payload`, `readAt?`, `dedupeKey?`, `createdAt`.
- Index: `(userId, createdAt desc)`, `(userId, readAt)`, unique `dedupeKey` where used.

### Team / TeamMembership / ProjectTeam (P0/Core)

- Team: `_id`, `workspaceId`, `name`, `description?`, `status` (`active|archived`), `createdAt`, `updatedAt`.
- TeamMembership: `_id`, `teamId`, `userId`, `role` (`lead|member`), `status`, `createdAt`.
- ProjectTeam: `_id`, `projectId`, `teamId`, `createdAt`. Unique index: `(projectId, teamId)`.
- Enforce same-workspace rule; team membership != project access.
- **Rule:** every project must have >=1 active associated Team; cannot remove last active Team without replacement/archive flow.

## Data Rules

- **Authorization source:** current persisted membership state.
- **Ordering:** server authoritative; use stable position strategy (fractional/indexed). Avoid duplicate ambiguous positions.
- **Concurrency:** `version` check on task updates/moves; 409 on stale.
- **Atomicity:** project+board+default columns bootstrap in transaction/recoverable flow; task move + activity in transaction where possible.
- **Soft delete/archive:** explicit policy; deleted/archived records excluded from active queries.
- **Isolation:** reject cross-workspace/project IDs. No resource leaks in 403/404.
- **Subtasks (R2):** one level; same project/board context; progress uses leaf work items.
## Canonical identity collections (app-scoped)

Collection names are **singular** with no trailing `s`; all keys are snake_case. `app_name` defaults to `vynzo` and scopes the seeded role set.

### `role`

| Key | Type | Notes |
|---|---|---|
| `app_name` | string | App discriminator, default `vynzo`; unique with `role_code` |
| `role_code` | string | Uppercase code, e.g. `OWNER`, `PROJECT_MANAGER` |
| `role_name` | string | Human label |
| `scope` | `workspace \| project \| team` | Primary scope |
| `description` | string? | Short purpose |
| `permissions` | string[] | Action strings, e.g. `task.create`, `board.view` |
| `is_system` | boolean | Seeded role; not user-editable |
| `is_active` | boolean | Soft-disable |
| `created_date`, `updated_date` | Date | Timestamps |

Indexes: unique `(app_name, role_code)`; `(app_name, scope, is_active)`.

### `member`

Keys: `app_name` (default `vynzo`), `role_codes` (string[], default `["MEMBER"]`, references `role.role_code`), `name`, `email` (unique), `password` (bcrypt hash, never returned), `is_active`, `created_date`, `updated_date`.

### `member_auth_token`

Keys: `app_name` (default `vynzo`), `member_id`, `token_hash` (SHA-256 of the refresh token, unique), `rotated_from`, `family_id`, `expires_at`, `revoked_at`, `device_info`, `ip_address`, `created_date`, `updated_date`. No raw token and no role snapshot is stored; roles are resolved from the user at request time.

Indexes: unique `token_hash`; `(app_name, member_id)`; `expires_at`.
