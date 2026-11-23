# Sprint S3 — Tasks & team ownership

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S3 |
| Release | R1 — Core collaborative workspace |
| Priority | P0 |
| Status | `[~]` |
| Flows | F5, F9 |
| Features | F-06, F-09 |
| Depends on | S2 |
| Blocks | S4, S5, S7 |

## Goal

Tasks are created, edited, assigned and deleted with required Team ownership.

## Features (one by one)

### F-06 — Team-based task ownership `PRD 5.6 part 1`
- **Scope:** Required eligible Team on every task; optional individual assignee; team views/filters without double counting.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-06
- **Status:** `[~]`


### F-09 — Task management `PRD 5.8`
- **Scope:** Task create/edit/assign/delete with version, reporter and timestamps; detail view; unauthorized direct ID access rejected.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-09
- **Status:** `[~]`


## Work items

- [x] Task create/edit/assign/delete with required teamId, eligible assignee, reporter/timestamps/version
- [x] Team views and filters: by status, by assignee, unassigned individual, overdue, workload
- [x] Task detail view; history preserved per activity policy

## Exit criteria (definition of done)

- [x] Task without eligible Team rejected (422/403)
- [x] Changes persist after refresh
- [x] Unauthorized direct ID access rejected

## Ceremony

- [x] Confirm prior sprint exit criteria passed before starting.
- [x] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [x] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|
| 2026-11-22 | S3 | Team-owned tasks with required team_id, version conflict (409), eligible assignee, 404-safe access implemented and covered by HTTP tests; same pre-existing 9 test failures remain. |

<!-- Add a row and set Status to [!] when blocked. -->
