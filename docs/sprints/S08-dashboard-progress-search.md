# Sprint S8 — Dashboard, progress & search

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S8 |
| Release | R1 — Core collaborative workspace |
| Priority | P1 |
| Status | `[~]` |
| Flows | F11, F12 |
| Features | F-15, F-16 |
| Depends on | S7 |
| Blocks | S9 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Users see an accurate, access-filtered work overview and can find work.

## Features (one by one)

### F-15 — Dashboard & project progress `PRD 5.14`
- **Scope:** Accessible workspaces/projects; task counts by status; my/overdue/recent tasks; progress denominator explained.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-15
- **Status:** `[ ]`


### F-16 — Search & filters `PRD 12.2 / 11`
- **Scope:** Filter by status, priority, assignee, team, due state; results access-filtered with empty/error states.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-16
- **Status:** `[ ]`


## Work items

- [ ] Dashboard: accessible workspaces/projects, task counts by status, my/overdue/recent tasks, activity
- [ ] Progress denominator defined using leaf work items; no double counting
- [ ] Search/filter by status, priority, assignee, team, due state

## Exit criteria (definition of done)

- [ ] Counts match persisted state and are access-filtered
- [ ] Empty states guide next action
- [ ] Search returns only permitted work

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
