# Design: S2 + S3 — Project, Team, Board, and Team-owned Tasks

**Date:** 2026-11-22
**Status:** Proposed — awaiting approval
**Size:** Large (multiple backend modules + frontend screens)

## Intent

Elaborate the workspace into a production-grade tenant with embedded member objects (`workspace_members_ids: [{...}]`), then implement S2 and S3: projects inside a workspace, teams inside projects, a primary board with four default columns, and tasks that must belong to an eligible team with optional individual assignment.

## Goals

1. Workspace document carries `workspace_members_ids: [{ user_id, role_code, status, joined_date }]`; S1 membership writes mirror into it.
2. Project creation atomically/recoverably creates initial Team, project↔team association, primary board, and four default columns.
3. Team CRUD + membership, project-team association, last-active-team protection.
4. Columns: create/rename/reorder/delete with non-empty guard.
5. Tasks: required `team_id`, optional eligible `assignee_id`, reporter, `version`, position, status/priority; create/edit/assign/delete with authZ and conflict handling.
6. Frontend: project list/create, board with columns and tasks, task create/edit.

## Non-goals

- Realtime/Socket.IO (S5), comments/activity (S7), drag-drop persistence mechanics (S4), DnD animations.
- Email/invitations beyond S1.
- No new npm dependencies; no commits/push without approval.

## Constraints

- Singular collection names, snake_case DB keys, `app_name` scoping.
- API envelope + Zod route schemas; OpenAPI regenerated.
- Server-side authZ: workspace membership → project access → team eligibility; deny by default.
- Keep S1 tests passing where the workspace shape changes are additive.

## Approaches

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | New domain modules `project/`, `board/`, `task/` with repositories/services/routes; workspace embedded members mirrored from S1 | Matches BACKEND_PLAN, keeps boundaries; larger number of files | **Chosen** |
| B | Put all new models in `workspace` module | Fewer folders, but violates module boundaries | Rejected |
| C | Backend model + API only, no UI | Faster, but sprint exit criteria mention UI states | Rejected — user asked for both sprints |

## Data model (production-grade keys)

- **workspace**: add `workspace_members_ids: [{ user_id, role_code, status, joined_date }]`, `description?`, `project_ids: [string]`.
- **project**: `project_id`, `workspace_id`, `name`, `description?`, `status` (`active|archived`), `visibility`, `start_date?`, `target_date?`, `owner_user_id`, `team_ids: [string]`, `primary_board_id`, timestamps.
- **team**: `team_id`, `workspace_id`, `name`, `description?`, `status` (`active|archived`), `member_ids: [{ user_id, role: TEAM_LEAD|TEAM_MEMBER }]`, timestamps.
- **board**: `board_id`, `project_id`, `name`, `type` (`primary`).
- **column**: `column_id`, `board_id`, `project_id`, `name`, `position` (number).
- **task**: `task_id`, `project_id`, `board_id`, `column_id`, `team_id` (required), `title`, `description?`, `priority`, `assignee_id?`, `reporter_id`, `due_date?`, `labels[]`, `position`, `version`, `status`, `deleted_at?`, timestamps.

Indexes: unique IDs per app; `(board_id, position)`, `(project_id, team_id)`, `(project_id, assignee_id)`, `(project_id, status)`.

## Integrity rules

- Team eligibility: team must belong to the project's workspace AND be associated to the project AND be active.
- Assignee eligibility: user must be an active workspace member and an active member of the task's team.
- Last-active team: a project with exactly one active team cannot remove/archive that team while project is active (409).
- Non-empty column cannot be deleted (409).
- Task update requires `expectedVersion`; stale → 409.
- Unauthorized direct ID access → 404-safe.

## Verification

Backend Vitest: workspace embedded members, project bootstrap (team + board + 4 columns), team eligibility, last-team guard, task team requirement, version conflict, 404-safe access. Frontend typecheck/build/lint.

## What's left to the builder

Implement after approval, backend first (models → repositories → services → routes → tests), then frontend screens, then update sprint trackers only when exit criteria pass.
