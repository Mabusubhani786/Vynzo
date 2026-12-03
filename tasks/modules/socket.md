# Socket.IO tasks

**Stack.** Socket.IO server attached to Fastify and `socket.io-client` in React. Each live room is scoped to one project. REST remains authoritative for board state. The current topology is one API process.

## SO-01 · Diagnose the invited member’s initial connection

**Flow.** E05 · The invited member opens the project board and reaches Synced.

**Depends on.** Existing invite and project flows E03–E04. **Scope.** Small investigation, then a focused fix supported by evidence. Start here.

- [ ] Re-run [core.spec.ts](../../frontend/tests/e2e/core.spec.ts) with two isolated browser contexts and trace the client state through [use-board-connection.ts](../../frontend/src/features/project/use-board-connection.ts) and [socket.ts](../../backend/src/shared/realtime/socket.ts).
- [ ] Determine whether the failure happens in transport setup, origin handling, token refresh, project authorization, room join, or refetch. Record error codes and timings while omitting credentials.
- [ ] Capture the failing case in a regression test, then fix the layer where it fails. Confirm both clients reach Synced and the member sees the owner’s committed task.

**Acceptance and verification.** The focused core Playwright spec passes repeatedly on the disposable replica set. The member receives the update without a manual reload.

## SO-02 · Verify reconnect, authorization changes, and failed writes

**Flow.** E05 · A member recovers after a disconnect and loses updates when access is removed.

**Depends on.** SO-01. **Scope.** Medium.

- [ ] Test network interruption and token expiry in independent browser sessions. On recovery, fetch authoritative board state and keep the existing bounded reconnect behavior.
- [ ] Test invalid project joins, active role change, and member removal with a board open. Reuse the REST access policy for join and delivery checks. Verify revoked access on the next protected read and before the next event is delivered.
- [ ] Test a failed task write. The second client should receive no success event. Verify valid updates still arrive after recovery and that switching projects does not retain the previous subscription.

**Acceptance and verification.** Network recovery restores the correct board. Unauthorized actors receive zero project updates after revocation. Rejected writes generate no success event. Run focused Socket.IO and browser regressions.

## SO-03 · Route committed changes to the right views

**Flows.** E08–E09 · Project-wide and planning views refresh when relevant changes arrive.

**Depends on.** SO-01. Coordinate with FE-03. **Scope.** Small.

- [ ] Reuse the existing project ID, event ID, event type, and version where available in [project-events.ts](../../backend/src/shared/realtime/project-events.ts). Pass the accepted change or a revision to views that need it, including planning-only changes.
- [ ] Coalesce nearby events, ignore duplicates, and refresh through scoped APIs. On reconnect, refresh affected views even if their selected board has no changed tasks.

**Acceptance and verification.** An off-board task change and a planning-only event refresh the appropriate views. Duplicate or out-of-project events leave UI state consistent. Run the paired FE-03 browser cases.

## SO-04 · Keep live events consistent with durable delivery

**Flow.** E11 · A client receives a committed change signal while the webhook worker can recover independently.

**Depends on.** DB-02, SO-02. **Scope.** Small.

- [x] Use the persisted event ID when publishing the corresponding live change after commit. Verify a rolled-back write never publishes success. Keep scoped REST refetch as the recovery path for missed socket events.
- [ ] Confirm the release topology. If multiple API instances are required, plan a shared Socket.IO adapter, sticky sessions for polling, and a two-instance delivery test before scaling.

**Acceptance and verification.** Live and durable consumers use the same stable event ID. Restart or a repeated live event leaves the client consistent with persisted state.
