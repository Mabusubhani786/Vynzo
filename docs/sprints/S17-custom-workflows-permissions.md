# Sprint S17 — Custom workflows & configurable permissions

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S17 |
| Release | R4 — Extensibility |
| Priority | P2 |
| Status | `[~]` |
| Flows | F4, F9 |
| Features | F-18, F-27 |
| Depends on | S16 |
| Blocks | S18 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Configurable behavior without privilege escalation.

## Features (one by one)

### F-18 — Multiple boards & custom workflows `PRD 12.3 / 18-R4`
- **Scope:** Additional boards and custom statuses/config validated; primary board and defaults preserved.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-18
- **Status:** `[ ]`


### F-27 — Configurable permissions `PRD 12.3 / 18-R4`
- **Scope:** Custom roles validated against allow-list; cannot grant access outside workspace/project; defaults preserved.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-27
- **Status:** `[ ]`


## Work items

- [ ] Additional boards and custom statuses/config validated; primary board and defaults preserved
- [ ] Custom roles validated against allow-list; cannot grant access outside workspace/project

## Exit criteria (definition of done)

- [ ] Customization validated
- [ ] No default regression or privilege escalation

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
