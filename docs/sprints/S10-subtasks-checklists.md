# Sprint S10 — Subtasks & checklists

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S10 |
| Release | R2 — Team productivity |
| Priority | P2 |
| Status | `[~]` |
| Flows | F10 |
| Features | F-07 |
| Depends on | S9 |
| Blocks | S11 |

See the [acceptance index](../../tasks/acceptance-index.md#sprints-s00s18) for implementation evidence and the tasks that own the remaining checks.

## Goal

One-level subtasks with required Team and accurate parent progress.

## Features (one by one)

### F-07 — Subtasks & checklists `PRD 5.6 part 2`
- **Scope:** One-level subtasks with required Team, same-project constraint, parent completion counts, leaf-item progress.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-07
- **Status:** `[ ]`


## Work items

- [ ] Subtask CRUD with required Team, same-project constraint, optional assignee
- [ ] Parent shows completed/total; progress uses leaf work items only; no silent auto-complete
- [ ] Explicit parent delete policy; unauthorized ID guessing rejected

## Exit criteria (definition of done)

- [ ] Subtasks persist with correct Team
- [ ] Parent progress accurate, no duplicate counting
- [ ] One-level depth enforced

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
