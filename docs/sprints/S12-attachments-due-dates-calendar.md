# Sprint S12 — Attachments, due dates & calendar

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S12 |
| Release | R2 — Team productivity |
| Priority | P2 |
| Status | `[~]` |
| Flows | F10, F12 |
| Features | F-20, F-21, F-22 |
| Depends on | S11 |
| Blocks | S13 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Richer work items: validated uploads, reminders and a calendar view.

## Features (one by one)

### F-20 — File attachments `PRD 12.3 / 18-R2`
- **Scope:** Validate size/type/extension; store outside public paths; authorize download by resource access.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-20
- **Status:** `[ ]`


### F-21 — Due-date reminders `PRD 12.3 / 18-R2`
- **Scope:** Due dates on tasks/subtasks; reminders via background worker; deduped; respect access.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-21
- **Status:** `[ ]`


### F-22 — Calendar & timeline views `PRD 18-R2/3`
- **Scope:** Calendar view by due date; respects project/team filters and access; no private data in payload.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-22
- **Status:** `[ ]`


## Work items

- [ ] Upload validation (size/type/extension), non-public storage, authorized download
- [ ] Due dates on tasks/subtasks; reminders via background worker, deduped, access-respecting
- [ ] Calendar view by due date respecting project/team filters and access

## Exit criteria (definition of done)

- [ ] Uploads validated and authorized
- [ ] Reminders reliable and deduped
- [ ] Calendar access-filtered

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
