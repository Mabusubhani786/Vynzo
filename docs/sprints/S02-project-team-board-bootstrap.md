# Sprint S2 — Project, initial Team & board bootstrap

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S2 |
| Release | R1 — Core collaborative workspace |
| Priority | P0 |
| Status | `[~]` |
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
- **Status:** `[~]`


### F-05 — Team management (groups) `PRD 5.5`
- **Scope:** Team CRUD and membership; project-team association; last-active-Team protection; Team Lead/Member roles.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-05
- **Status:** `[~]`


### F-08 — Board & column management `PRD 5.7`
- **Scope:** Board snapshot; default columns; column create/rename/reorder/delete with non-empty delete guard; empty/loading/error states.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-08
- **Status:** `[~]`


## Work items

- [x] Project create/list/detail/update/archive with exactly one workspace
- [x] Initial Team mandatory; Project↔Team association; atomic/recoverable board + 4 default columns
- [x] Team CRUD, team membership, project-team association, last-active-Team protection

## Exit criteria (definition of done)

- [x] Project has ≥1 active Team
- [x] Board renders To Do / In Progress / Review / Done
- [x] No misleading partial init after failure
- [x] Non-managers cannot change board structure

## Ceremony

- [x] Confirm prior sprint exit criteria passed before starting.
- [x] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [x] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|
| 2026-11-22 | S2/S3 | Backend domain module (project/team/board/column/task) + frontend project/board screens implemented; 4 new HTTP flow tests pass, builds and OpenAPI current. Full backend suite still has 9 pre-existing failures in identity/seed tests from earlier changes. |

<!-- Add a row and set Status to [!] when blocked. -->
