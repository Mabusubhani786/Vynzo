# Design: S1 — Workspace & membership

**Date:** 2026-11-22
**Status:** Proposed — awaiting approval
**Size:** Medium (backend modules + frontend screens)

## Intent

Implement sprint S1: the OWNER creates a workspace, invites a member, and the invitee accepts with the correct role. Workspace data must be visible only to active members; unauthorized access must be 403/404-safe.

## Goals

1. Backend REST endpoints for workspace create/list/detail/update, member list, invitation create/validate/accept/revoke.
2. Server-side authZ: active workspace membership required; owner/admin only for workspace edits, invites and revokes.
3. Invitations: non-guessable single-use token, hashed at rest, expiring, duplicate-active prevention (409), intended-email only.
4. Frontend screens: workspace list/create + switch, member list, invite form, invitation accept page.
5. Reuse existing stack and patterns; no new npm dependencies.

## Non-goals

- No project/board/task work (S2+).
- No email delivery; show the invitation link in the UI for the dev flow.
- No Socket.IO.
- No deploy infra, no push to git without approval.

## Constraints

- Singular collection names with snake_case keys: existing `user`, `role`, `workspace`, `user_auth_token`; new `workspace_membership`, `invitation`.
- API envelope from `shared/utils/response.ts`; Zod route schemas + OpenAPI regeneration.
- All authZ server-side; private data never in logs (invitation tokens hashed).
- Frontend uses existing API client, auth context, shadcn/Base UI + Tailwind tokens, TanStack Router.

## Approaches

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Dedicated `workspace` module with models, repository, service, routes; frontend context + minimal screens | Clean boundaries, matches BACKEND_PLAN, moderate code | **Chosen** |
| B | Add workspace logic into existing `identity` module | Less files, but mixes tenant concerns with auth | Rejected — violates module boundaries |
| C | Backend only, defer frontend | Faster, but sprint exit criteria needs a user-visible flow | Rejected — user asked for both |

## Design — backend

- **Models** (`src/modules/workspace/`):
  - `workspace.model.ts` already exists (`workspace_id`, `app_name`, `name`, `owner_user_id`, `status`); add `description`, `image?` if needed.
  - `workspace-membership.model.ts`: `app_name`, `workspace_id`, `user_id`, `role_code`, `status` (`active|removed`), timestamps; unique `(workspace_id, user_id)`.
  - `invitation.model.ts`: `app_name`, `workspace_id`, `email`, `role_code`, `token_hash`, `expires_at`, `revoked_at?`, `accepted_at?`, `invited_by`, timestamps; index `(workspace_id, email, status)` for duplicate-active check.
- **Repository**: interface + Mongo implementation for workspaces, memberships, invitations (same pattern as identity repository).
- **Service**: createWorkspace (creator becomes OWNER membership atomically via transaction where available, else recoverable), list/detail/update (authZ), listMembers, createInvitation, validateInvitation, acceptInvitation, revokeInvitation.
- **Routes**:
  - `POST /api/v1/workspaces`, `GET /api/v1/workspaces`, `GET /api/v1/workspaces/:workspaceId`, `PATCH /api/v1/workspaces/:workspaceId`, `GET /api/v1/workspaces/:workspaceId/members`
  - `POST /api/v1/workspaces/:workspaceId/invitations`, `GET /api/v1/invitations/:token`, `POST /api/v1/invitations/:token/accept`, `POST /api/v1/invitations/:invitationId/revoke`
- **AuthZ rules**: deny by default; active membership required for workspace reads; OWNER/ADMIN for update/invite/revoke; accept requires authenticated user whose email matches invitation (case-insensitive); revoke/expired/used tokens return safe 404/410.
- **Tests**: Vitest with in-memory repo, following the existing RED→GREEN pattern (workspace authorization, duplicate invite 409, single-use accept, revoked token rejection).

## Design — frontend

- Add a `workspace` API module and a `WorkspaceProvider` (React context) for the selected workspace, loaded from `/workspaces`; no new state library.
- Routes: `/workspaces` (list + create + switch), `/workspaces/:workspaceId/members` (member list + invite form + pending invites + revoke), `/invitations/:token` (validate + accept).
- Use existing `Button`, `Input`, `Card`-like token classes, accessible forms (labels, inline errors, `aria-live`), and the existing error summary pattern from `AuthForm`.
- After workspace create/accept, navigate into the workspace; the main layout shows the active workspace name.

## Verification

- `npm run verify` in backend (build + Vitest + OpenAPI drift).
- Frontend typecheck/build/lint.
- No live DB/browser if unavailable; report that explicitly.

## What's left to the builder

Implement after approval: TDD backend first (models → repository → service → routes), then frontend, then update S1 status and the index only when exit criteria pass.
