# Sprint S1 — Workspace & membership

> Sprint-wise plan for Vynzo. Full flow/feature traceability: [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md). Index: [README](./README.md).

| Field | Value |
|---|---|
| Sprint | S1 |
| Release | R1 — Core collaborative workspace |
| Priority | P0 |
| Status | `[ ]` |
| Flows | F1, F2, F3 |
| Features | F-02, F-03 |
| Depends on | S0 |
| Blocks | S2 |

## Goal

Owner creates a workspace and invites a member who accepts with the correct role.

## Features (one by one)

### F-02 — Workspace management `PRD 5.2`
- **Scope:** Workspace create/list/detail/update; creator becomes owner; member list; switch between accessible workspaces.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-02
- **Status:** `[ ]`


### F-03 — Invitations & membership `PRD 5.3`
- **Scope:** Invite by email + allowed role; non-guessable single-use expiring token; validate/accept/revoke; duplicate-active protection.
- **Full acceptance criteria:** [master plan](../FLOW_SPRINT_IMPLEMENTATION_PLAN.md) → F-03
- **Status:** `[ ]`


## Work items

- [ ] Workspace create/list/detail/update, owner role, member list, workspace switcher
- [ ] Invitation create/validate/accept/revoke; non-guessable single-use token with expiry
- [ ] Duplicate active invite prevented (409); token never logged or sent to analytics

## Exit criteria (definition of done)

- [ ] Owner → invite → accept yields correct membership role
- [ ] Unauthorized enumeration returns 403/404-safe
- [ ] Workspace visible only to active members

## Ceremony

- [ ] Confirm prior sprint exit criteria passed before starting.
- [ ] Verify tests, typecheck, lint and security checks; mark features `[x]` only when their acceptance criteria in the master plan are all met.
- [ ] On close: set this file's Status to `[x]` and update the [index tracker](./README.md).

## Blockers & change log

| Date | Item | Reason |
|---|---|---|

<!-- Add a row and set Status to [!] when blocked. -->
