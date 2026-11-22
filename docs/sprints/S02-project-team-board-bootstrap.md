# Sprint S2 — Project, initial Team & board bootstrap

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S2 |
| Release | R1 — Core collaborative workspace |
| Priority | P0 |
| Status | `[ ]` |
| Flows | F4, F9 |
| Features | F-04, F-05, F-08 |
| Depends on | S1 |
| Blocks | S3 |

## Goal

An authorized user creates a usable project with at least one Team and a board with default columns.

## Features (one by one)

### F-04 — Project management `PRD 5.4`
- **Scope:** Project create/list/detail/update/archive; initial Team required; atomic primary board + 4 default columns.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-04
- **Status:** `[ ]`


### F-05 — Team management (groups) `PRD 5.5`
- **Scope:** Team CRUD and membership; project-team association; last-active-Team protection; Team Lead/Member roles.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-05
- **Status:** `[ ]`


### F-08 — Board & column management `PRD 5.7`
- **Scope:** Board snapshot; default columns; column create/rename/reorder/delete with non-empty delete guard; empty/loading/error states.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-08
- **Status:** `[ ]`


## Work items

- [ ] Project create/list/detail/update/archive with exactly one workspace
- [ ] Initial Team mandatory; Project↔Team association; atomic/recoverable board + 4 default columns
- [ ] Team CRUD, team membership, project-team association, last-active-Team protection

## Exit criteria (definition of done)

- [ ] Project has ≥1 active Team
- [ ] Board renders To Do / In Progress / Review / Done
- [ ] No misleading partial init after failure
- [ ] Non-managers cannot change board structure

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
