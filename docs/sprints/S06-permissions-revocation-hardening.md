# Sprint S6 — Permissions & revocation hardening

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S6 |
| Release | R1 — Core collaborative workspace |
| Priority | P0 |
| Status | `[~]` |
| Flows | F2, F3, F7 |
| Features | Cross-cutting (F-01…F-12) |
| Depends on | S5 |
| Blocks | S7 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Close authorization gaps and make revocation effective across every surface.

## Features (one by one)

No new feature ID. Hardening work applied across F-01…F-12:

- authN + server-side authZ on every endpoint and socket join.
- Negative tests for cross-workspace access, revoked members, removed team members.
- No secrets, tokens or private data in logs, errors or events.

## Work items

- [ ] authN + server-side authZ on every endpoint and socket join
- [ ] Negative tests: cross-workspace access, revoked member mid-session, removed team member eligibility
- [ ] No secrets/tokens/private data in logs, errors or events; generic user errors

## Exit criteria (definition of done)

- [ ] All protected endpoints and rooms covered by authZ
- [ ] Revocation effective during active session
- [ ] Permission-denial tests pass

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
