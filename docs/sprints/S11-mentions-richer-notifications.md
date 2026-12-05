# Sprint S11 — Mentions & richer notifications

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S11 |
| Release | R2 — Team productivity |
| Priority | P2 |
| Status | `[~]` |
| Flows | F8 |
| Features | F-19 |
| Depends on | S10 |
| Blocks | S12 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Mention-based notifications for eligible, authorized recipients.

## Features (one by one)

### F-19 — Mentions `PRD 12.3 / 18-R2`
- **Scope:** Mention resolves only to eligible members; authorized-only notification; deduped.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-19
- **Status:** `[ ]`


## Work items

- [ ] Mention syntax resolves only to eligible project members
- [ ] Notification created only if mentioned user can access the resource; deduped

## Exit criteria (definition of done)

- [ ] Correct authorized recipients notified
- [ ] No private identifiers leaked to non-members

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
