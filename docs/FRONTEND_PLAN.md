# Vynzo Frontend Plan

## Current State

Vite, React, TypeScript, TanStack Router, Tailwind and shadcn/Base UI power the app. Feature modules under `frontend/src/features/` own product UI and API calls. `frontend/src/lib/api.ts` handles authenticated REST, and `use-board-connection.ts` handles Socket.IO refresh. Route loaders own initial server state. Local state handles forms and panel interactions, and Zustand holds shared session and workspace state.

Use the [acceptance index](../tasks/acceptance-index.md) for current coverage and [frontend tasks](../tasks/modules/frontend.md) for work left. The milestones below describe the delivery sequence.

## Route Map

| Route | Purpose | Auth |
|---|---|---|
| `/sign-in`, `/sign-up` | Auth and immediate access after signup | Public |
| `/validate` | Legacy redirect to sign-in or the dashboard | Public |
| `/notifications` | Personal inbox and history | Auth |
| `/invitations/$token` | Invitation accept | Public then auth |
| `/onboarding` | Create first workspace | Auth |
| `/workspaces` | Workspace list/switch | Auth |
| `/workspaces/$workspaceId` | Workspace dashboard | Auth + member |
| `/workspaces/$workspaceId/projects/$projectId` | Project overview/board | Auth + project access |
| `/workspaces/$workspaceId/teams` | Project teams | Auth + project access |
| `/workspaces/$workspaceId/members` | Member roster and permission-gated invitations | Auth + member |
| `/settings` | Profile | Auth |

## Feature Plan

### P0 - Core Journey

1. **App foundation**
   - Use route loaders, an API client with credentials and refresh handling, and route error states.
   - Env: `VITE_API_URL`.
2. **Auth**
   - Sign-up/sign-in forms, field validation, session bootstrap (`/auth/me`), logout.
   - Route guards for protected layouts; redirect unauthenticated to sign-in.
3. **Workspace**
   - Create/list/switch workspace; dashboard empty states.
4. **Project + board + team**
   - Create project with initial Team, load board/default columns, project header, team filter.
5. **Tasks**
   - Create/edit/delete task in detail sheet; **Team required**, optional assignee; priority/due date.
6. **DnD + realtime**
   - Board columns and cards with native drag handling; optimistic move with rollback on 409/error.
   - Socket connect on board, join authorized room, handle `task.*`, `column.*`; reconnect refetch.
7. **Permissions/UX states**
   - Hide/disable unauthorized actions; loading/empty/error/denied/reconnecting states.

### P1 - Collaboration

- Comments panel, activity feed, notifications center, project progress summary, search/filters.
- Keyboard move-task alternative and improved conflict feedback.

### Team Management (P0/Core)

- Team CRUD/membership UI, project-team association, team filter/chip on tasks, required Team field in task form.

### Release 2

- Subtask UI (one level), group progress views, descriptions/comments, attachments, reminders/calendar.

## Component Inventory

| Component | Notes |
|---|---|
| `AppShell` | Sidebar/topbar/workspace switcher/profile/notifications |
| `AuthForm` | Shared sign-in/sign-up with field validation |
| `WorkspaceSwitcher` | Zustand selected workspace; sync with route |
| `ProjectCard/List` | Dashboard projects |
| `BoardView` | Columns + DnD context + realtime status |
| `Column` | Header, count, add task, droppable |
| `TaskCard` | Title, priority, assignee, due date, labels/group |
| `TaskDetailSheet` | Edit fields, comments/activity tabs later |
| `MemberTable` | Roles, invite, remove/revoke |
| `EmptyState/ErrorState/LoadingSkeleton` | Reusable state components |

## Data/Realtime Handling

- Route loaders and feature APIs load scoped data. Mutations reconcile with persisted responses and invalidate affected routes.
- Realtime event handler: dedupe by `eventId`; ignore stale version; refetch board on gap/conflict.
- Optimistic DnD: snapshot previous board, apply move, rollback on error/conflict.

## Accessibility Checklist

- Keyboard nav for all controls; visible focus.
- Arrow-key task movement and explicit move controls.
- Dialog/sheet focus trap + restore.
- Form errors associated with inputs.
- `aria-live="polite"` for sync/conflict toasts.

## Testing Plan

| Level | Tool | Minimum |
|---|---|---|
| Unit/component | Node test runner and Playwright | Auth forms, task card/detail, permission gating, empty/error states |
| Browser API fixtures | Playwright routing | Auth, board load, mutation failure/conflict |
| E2E | Playwright | P0 journey: sign up -> workspace -> project -> task -> move -> second session sees update |

## Implementation Milestones

1. Foundation/providers/routes/guards.
2. Auth + workspace.
3. Project + board read.
4. Task CRUD.
5. DnD + realtime + conflict handling.
6. Polish: states, accessibility, responsive, tests.
