# Sprint S4 — Ordering & drag-and-drop

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S4 |
| Release | R1 — Core collaborative workspace |
| Priority | P0 |
| Status | `[~]` |
| Flows | F6 |
| Features | F-10 |
| Depends on | S3 |
| Blocks | S5 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Moves and reorders persist and recover safely from conflicts.

## Features (one by one)

### F-10 — Drag-and-drop & ordering `PRD 5.9`
- **Scope:** Move/reorder with optimistic UI, 409 version conflict, rollback/reconcile, keyboard-accessible fallback.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-10
- **Status:** `[ ]`


## Work items

- [ ] PATCH /tasks/:id/move with columnId, position, expectedVersion
- [ ] Optimistic UI preview; rollback or reconcile on failure; 409 conflict handling
- [ ] Keyboard-accessible alternative for DnD; cross-project move blocked

## Exit criteria (definition of done)

- [ ] Order survives refresh
- [ ] Stale move returns 409 and UI reconciles
- [ ] Failed move never leaves misleading board

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
