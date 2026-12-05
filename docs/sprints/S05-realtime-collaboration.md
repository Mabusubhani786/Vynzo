# Sprint S5 — Realtime collaboration

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S5 |
| Release | R1 — Core collaborative workspace |
| Priority | P0 |
| Status | `[~]` |
| Flows | F7 |
| Features | F-12 |
| Depends on | S3, S4 |
| Blocks | S6, S7 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Two authorized sessions see confirmed changes without refresh.

## Features (one by one)

### F-12 — Realtime board synchronization `PRD 5.11`
- **Scope:** Authenticated Socket.IO handshake; board room authZ; persist-first events with eventId/version; dedupe; reconnect refetch.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-12
- **Status:** `[ ]`


## Work items

- [ ] Authenticated Socket.IO handshake; board room authZ; channels scoped to board/project
- [ ] Persist-first events carrying eventId, type, resourceId, projectId, boardId, actorId, version, occurredAt
- [ ] Client dedupe by eventId; reconnect status + refetch reconcile

## Exit criteria (definition of done)

- [ ] Two sessions receive confirmed task change
- [ ] Unauthorized join denied
- [ ] Reconnect reconciles to persisted state
- [ ] Failed mutation broadcasts no success event

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
