# Vynzo — Sprint-wise files

> One Markdown file per sprint. Full flow/feature traceability and per-feature acceptance criteria: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md).

The [acceptance index](../../tasks/acceptance-index.md) maps implemented scope and open verification to the owning tasks. A sprint in progress still has acceptance evidence or scope to reconcile.

## Sprint index

| Sprint | File | Release | Priority | Features | Status |
|---|---|---|---|---|---|
| S0 — Foundation & authentication | [S00-foundation-authentication.md](./S00-foundation-authentication.md) | R1 | P0 | F-01 | `[x]` |
| S1 — Workspace & membership | [S01-workspace-membership.md](./S01-workspace-membership.md) | R1 | P0 | F-02, F-03 | `[~]` |
| S2 — Project, initial Team & board bootstrap | [S02-project-team-board-bootstrap.md](./S02-project-team-board-bootstrap.md) | R1 | P0 | F-04, F-05, F-08 | `[~]` |
| S3 — Tasks & team ownership | [S03-tasks-team-ownership.md](./S03-tasks-team-ownership.md) | R1 | P0 | F-06, F-09 | `[~]` |
| S4 — Ordering & drag-and-drop | [S04-ordering-drag-drop.md](./S04-ordering-drag-drop.md) | R1 | P0 | F-10 | `[~]` |
| S5 — Realtime collaboration | [S05-realtime-collaboration.md](./S05-realtime-collaboration.md) | R1 | P0 | F-12 | `[~]` |
| S6 — Permissions & revocation hardening | [S06-permissions-revocation-hardening.md](./S06-permissions-revocation-hardening.md) | R1 | P0 | cross-cutting | `[~]` |
| S7 — Comments, activity & notifications | [S07-comments-activity-notifications.md](./S07-comments-activity-notifications.md) | R1 | P1 | F-11, F-13, F-14 | `[~]` |
| S8 — Dashboard, progress & search | [S08-dashboard-progress-search.md](./S08-dashboard-progress-search.md) | R1 | P1 | F-15, F-16 | `[~]` |
| S9 — Member & role refinements | [S09-member-role-refinements.md](./S09-member-role-refinements.md) | R1 | P1 | F-17 | `[~]` |
| S10 — Subtasks & checklists | [S10-subtasks-checklists.md](./S10-subtasks-checklists.md) | R2 | P2 | F-07 | `[~]` |
| S11 — Mentions & richer notifications | [S11-mentions-richer-notifications.md](./S11-mentions-richer-notifications.md) | R2 | P2 | F-19 | `[~]` |
| S12 — Attachments, due dates & calendar | [S12-attachments-due-dates-calendar.md](./S12-attachments-due-dates-calendar.md) | R2 | P2 | F-20, F-21, F-22 | `[~]` |
| S13 — Saved views & advanced filters | [S13-saved-views-advanced-filters.md](./S13-saved-views-advanced-filters.md) | R2 | P2 | F-23 | `[~]` |
| S14 — Sprint planning & backlog | [S14-sprint-planning-backlog.md](./S14-sprint-planning-backlog.md) | R3 | P2 | F-24 | `[~]` |
| S15 — Timeline/Gantt, milestones & dependencies | [S15-timeline-dependencies.md](./S15-timeline-dependencies.md) | R3 | P2 | F-25 | `[~]` |
| S16 — Workload, capacity & advanced reporting | [S16-workload-reporting.md](./S16-workload-reporting.md) | R3 | P2 | F-26 | `[~]` |
| S17 — Custom workflows & configurable permissions | [S17-custom-workflows-permissions.md](./S17-custom-workflows-permissions.md) | R4 | P2 | F-18, F-27 | `[~]` |
| S18 — Integrations, API, audit & deferred P2 | [S18-integrations-api-audit.md](./S18-integrations-api-audit.md) | R4 | P2 | F-28, F-29, F-30 | `[~]` |

## Release gates

| Release | Sprints | Gate |
|---|---|---|
| R1 | S0–S9 | P0 journey works end-to-end, permission-aware, with confirmed realtime sync |
| R2 | S10–S13 | Team productivity features usable and access-scoped |
| R3 | S14–S16 | Planning views reflect persisted, access-filtered data |
| R4 | S17–S18 | External access gated, audited, no default-behavior regression |

## Execution rules

- Sprints are sequential (S0 → S18); start only when the prior sprint's exit criteria pass.
- Status: `[ ]` planned · `[~]` in progress · `[x]` done · `[!]` blocked.
- Protect the P0 path if time runs short (PRD §12.4); defer P1/P2 sprints rather than partially completing them.
- A feature is done only when all its acceptance criteria in the master plan are met.
- On close, update both the sprint file Status and this index.

## Change log

| Date | Change |
|---|---|
| 2026-11-22 | Split combined sprint plan into one file per sprint (S0–S18). |
| 2026-12-05 | Reconciled S04–S18 to in progress and linked pending acceptance. |
