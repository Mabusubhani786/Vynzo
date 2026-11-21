# Vynzo Frontend Plan

## Current State

- Vite 8 + React 19 + TS ~6, TanStack Router, Tailwind 4, shadcn/Base UI, theme provider.
- Routes exist for auth (`sign-in`, `sign-up`, `validate`) and main layout placeholders (`home`, `about`, `settings`).
- No API client, server-state cache, realtime client, workspace/project/board domain UI, or tests.

## Target Architecture

```text
frontend/src/
  app/                  # app bootstrap/providers
  routes/               # TanStack Router file routes
  features/
    auth/
    workspaces/
    projects/
    board/
    tasks/
    groups/             # post-P0 increment
    comments/           # P1
    notifications/      # P1
    activity/           # P1
  components/
    ui/                 # shadcn/base primitives
    layout/
    common/
  hooks/
  lib/
    api/                # fetch wrapper, endpoint functions
    realtime/           # socket.io-client
    query/              # TanStack Query client/keys
    validation/         # zod schemas/shared contracts
  stores/               # zustand UI-only state
  types/
  test/
```

## Key Decisions

| Area | Decision | Why |
|---|---|---|
| Server state | TanStack Query | Cache, mutation lifecycle, invalidation, loading/error states. |
| UI state | Zustand (small) | Workspace switcher, panel open, filters; no duplicated server entities. |
| Forms | React Hook Form + Zod | Low boilerplate, consistent validation. |
| DnD | dnd-kit | Accessible Kanban drag/drop + keyboard alternative. |
| Realtime | socket.io-client | Confirmed events -> targeted query invalidation/update. |
| Tables | TanStack Table later | Team/task advanced views; not required for basic board. |
| Rich text | Tiptap later | Only when formatted descriptions/comments needed. |

## Route Map

| Route | Purpose | Auth |
|---|---|---|
| `/sign-in`, `/sign-up` | Auth | Public |
| `/invite/:token` | Invitation accept | Public then auth |
| `/onboarding` | Create first workspace | Auth |
| `/workspaces` | Workspace list/switch | Auth |
| `/w/:workspaceId` | Workspace dashboard | Auth + member |
| `/w/:workspaceId/projects/:projectId` | Project overview/board | Auth + project access |
| `/w/:workspaceId/projects/:projectId/teams` | Project teams | Auth + project access |
| `/w/:workspaceId/settings/members` | Members/invitations | Auth + admin/owner |
| `/settings/profile` | Profile | Auth |

## Feature Plan

### P0 - Core Journey

1. **App foundation**
   - Add `QueryClientProvider`, API client with credentials/401 handling, toast/error boundary.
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
   - dnd-kit columns/cards; optimistic move with rollback on 409/error.
   - Socket connect on board, join authorized room, handle `task.*`, `column.*`; reconnect refetch.
7. **Permissions/UX states**
   - Hide/disable unauthorized actions; loading/empty/error/denied/reconnecting states.

### P1 - Collaboration

- Comments panel, activity feed, notifications center, project progress summary, search/filters.
- Keyboard move-task alternative and improved conflict feedback.

### Team Management (P0/Core)

- Team CRUD/membership UI, project-team association, team filter/chip on tasks, required Team field in task form.

### Release 2

- Subtask UI (one level), group progress views, Tiptap descriptions/comments, attachments, reminders/calendar.

## Component Inventory

| Component | Notes |
|---|---|
| `AppShell` | Sidebar/topbar/workspace switcher/profile/notifications |
| `AuthForm` | Shared sign-in/sign-up with Zod |
| `WorkspaceSwitcher` | Zustand selected workspace; sync with route |
| `ProjectCard/List` | Dashboard projects |
| `BoardView` | Columns + DnD context + realtime status |
| `Column` | Header, count, add task, droppable |
| `TaskCard` | Title, priority, assignee, due date, labels/group |
| `TaskDetailSheet` | Edit fields, comments/activity tabs later |
| `MemberTable` | Roles, invite, remove/revoke |
| `EmptyState/ErrorState/LoadingSkeleton` | Reusable state components |

## Data/Realtime Handling

- Query keys: `['me']`, `['workspaces']`, `['workspace',id]`, `['board',projectId]`, `['task',id]`, `['notifications']`.
- Mutations invalidate smallest affected query or patch cache.
- Realtime event handler: dedupe by `eventId`; ignore stale version; refetch board on gap/conflict.
- Optimistic DnD: snapshot previous board, apply move, rollback on error/conflict.

## Accessibility Checklist

- Keyboard nav for all controls; visible focus.
- dnd-kit keyboard sensors and "Move to column" menu fallback.
- Dialog/sheet focus trap + restore.
- Form errors associated with inputs.
- `aria-live="polite"` for sync/conflict toasts.

## Testing Plan

| Level | Tool | Minimum |
|---|---|---|
| Unit/component | Vitest + RTL | Auth forms, task card/detail, permission gating, empty/error states |
| API mocking | MSW | Auth, board load, mutation failure/conflict |
| E2E | Playwright | P0 journey: sign up -> workspace -> project -> task -> move -> second session sees update |

## Implementation Milestones

1. Foundation/providers/routes/guards.
2. Auth + workspace.
3. Project + board read.
4. Task CRUD.
5. DnD + realtime + conflict handling.
6. Polish: states, accessibility, responsive, tests.
