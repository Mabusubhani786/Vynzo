# Sprint S7 — Comments, activity & notifications

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S7 |
| Release | R1 — Core collaborative workspace |
| Priority | P1 |
| Status | `[~]` |
| Flows | F8 |
| Features | F-11, F-13, F-14 |
| Depends on | S6 |
| Blocks | S8 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Discussion and audit trail collaborate safely.

## Features (one by one)

### F-11 — Comments & collaboration `PRD 5.10`
- **Scope:** Comment create/edit/delete own; author + timestamp; live update; visible only to users with task access.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-11
- **Status:** `[ ]`


### F-13 — Notifications `PRD 5.12`
- **Scope:** Notification list + mark-read; correct recipients; dedupe per event+recipient; authorization re-check on link open.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-13
- **Status:** `[ ]`


### F-14 — Activity history `PRD 5.13`
- **Scope:** Cursor-paginated feed with actor/action/resource/time; project-scoped, human-readable, authorized-only.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-14
- **Status:** `[ ]`


## Work items

- [ ] Comment create/edit/delete own with author + timestamp; live update; task-access scoped
- [ ] Notification list + mark-read; correct recipients; dedupe; link re-checks authorization
- [ ] Activity feed with cursor pagination for project/task/member/column changes

## Exit criteria (definition of done)

- [ ] Authorized-only reads and writes
- [ ] Duplicate events do not create duplicate records
- [ ] No notification leaks private resources

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
