# Sprint S18 — Integrations, API, audit & deferred P2

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S18 |
| Release | R4 — Extensibility |
| Priority | P2 |
| Status | `[~]` |
| Flows | F12 |
| Features | F-28, F-29, F-30 |
| Depends on | S17 |
| Blocks | — |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

Extend and govern the product with gated external access.

## Features (one by one)

### F-28 — Integrations, import/export, public API & webhooks `PRD 18-R4`
- **Scope:** Scoped revocable API keys/webhooks, rate limiting, payloads with only authorized data, validated imports.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-28
- **Status:** `[ ]`


### F-29 — Workspace audit & governance `PRD 12.3 / 18-R4`
- **Scope:** Audit export scoped to workspace; redacts secrets/PII per policy; access-restricted.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-29
- **Status:** `[ ]`


### F-30 — Recurring tasks `PRD 12.3`
- **Scope:** Recurrence generates tasks in same project/Team context; no duplicate generations; access preserved.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-30
- **Status:** `[ ]`


## Work items

- [ ] Public API/webhooks with scoped revocable keys and rate limiting; validated imports
- [ ] Workspace audit export with redaction and access restriction
- [ ] Recurring tasks within same project/Team context, no duplicate generation

## Exit criteria (definition of done)

- [ ] FULL ROADMAP GATE: external access gated and audited
- [ ] No private data in payloads or exports
- [ ] No default-behavior regression

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
