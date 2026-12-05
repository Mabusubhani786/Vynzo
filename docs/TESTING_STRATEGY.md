# Vynzo Testing Strategy

Aligned with PRD section 16 and Tech Stack section 8. Deployment infra on hold; tests run locally/CI quality checks.

## Goals

- Protect P0 core journey: auth -> workspace -> invite -> project -> board -> task -> move/realtime.
- Enforce permission boundaries and no data leaks.
- Catch regressions in ordering, concurrency, and realtime reconciliation.

## Test Pyramid

| Level | Tools | Scope | Target |
|---|---|---|---|
| Unit | Backend Vitest, frontend Node test runner | Validators, ordering and planning rules | Fast checks |
| UI behavior | Playwright | Forms, task detail, board states and permission-gated UI | Key browser paths |
| Integration/API | Vitest + Fastify `inject()` | Auth, RBAC, CRUD, validation, 401/403/404/409/422 | Core backend contracts |
| Realtime | Socket.IO client in Vitest | Auth handshake, room join deny/allow, confirmed events, dedupe/reconnect | Collaboration safety |
| E2E | Playwright | Critical user journeys across browser sessions | P0 smoke + regression |

## Required Scenarios

### Auth & Session
- Register/login/logout/refresh/expired session.
- Invalid credentials generic; revoked refresh rejected.

### Permissions
- Workspace/project/member/viewer boundaries.
- Direct ID access denied (403/404-safe).
- Removed member loses access and realtime updates.

### Workspace/Project/Team/Board
- Create workspace/invite/accept/revoke.
- Project bootstrap creates initial Team + primary board + 4 default columns atomically.
- Cannot create project without Team; cannot remove last active project Team without replacement.
- Column reorder/delete rules.

### Tasks & DnD
- Create/edit/assign/delete task; **teamId required**; team must be associated with project.
- Assignee eligibility and team policy.
- Move/reorder persists; stale version returns 409.
- Optimistic UI rollback on failure.

### Realtime
- Two users see confirmed task/column changes.
- No event before persist; dedupe by eventId; reconnect refetch.

### P1/Increment (when implemented)
- Comment/activity/notification authorization.
- Team association rules; team membership != project access.
- Subtask one-level depth, leaf progress counting.

## Fixtures & Practices

- Isolated factories/fixtures: user, workspace, membership, project, board, column, task.
- Mock external services (email provider) behind interface.
- Use Playwright route fixtures for browser error and recovery states where an API fixture is useful.
- No flaky sleeps; wait for conditions/events.
- Cover negative paths, not only happy path.

## Quality Gates

- Lint, typecheck, unit/integration tests pass before PR merge.
- E2E smoke for P0 journey before release candidate.
- Accessibility smoke: keyboard/focus/labels for core screens.
- Security checks: no secrets, authZ tests, dependency audit as available.
