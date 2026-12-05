# Socket.IO tasks

**Stack.** Socket.IO server attached to Fastify and `socket.io-client` in React. Each live room is scoped to one project. REST remains authoritative for board state. The current topology is one API process.

## SO-01 · Diagnose the invited member’s initial connection

**Flow.** E05 · The invited member opens the project board and reaches Synced.

**Depends on.** Existing invite and project flows E03–E04. **Scope.** Small investigation, then a focused fix supported by evidence. Start here.

- [x] Reproduce the invited member's timeout with the existing browser spec and trace the transport and room authorization stages without logging credentials.
- [x] Identify the transport failure with an inline polling check. Fastify served REST on both loopback addresses when bound to `localhost`. The secondary HTTP listener returned 404 for Engine.IO polling because Socket.IO was attached to the primary listener.
- [x] Bind the API and Socket.IO to one address with `API_BIND_ADDRESS`, which defaults to `127.0.0.1`. A deployment can set a different IP explicitly. Join the scoped room before acknowledging a connection.
- [x] Confirm the invited member reaches Synced and receives the owner's committed task on both repetitions of the existing browser spec. All eight browser runs passed after the listener fix.

**Acceptance and verification.** The focused core Playwright spec passes repeatedly on the disposable replica set. The member receives the update without a manual reload.

## SO-02 · Verify reconnect, authorization changes, and failed writes

**Flow.** E05 · A member recovers after a disconnect and loses updates when access is removed.

**Depends on.** SO-01. **Scope.** Medium.

- [x] Verify backend disconnect and reconnect with independent Socket.IO clients. Expired tokens close idle sockets, refresh permits reconnection, and a scoped REST read returns work committed during the interruption.
- [x] Verify invalid tokens, origins, and project joins, plus live role demotion and workspace removal. Join and delivery reuse REST project authorization. A removed member loses the room and receives a denial on the next REST read.
- [x] Verify that a rejected task move emits no event. Verify committed task and planning events on the project room and confirm no delivery to another project room.
- [x] Verify in Chrome that a network interruption triggers reconnect and an authoritative refetch, and that switching projects stops events from the previous room.
- [x] Verify token expiry recovery in Chrome. A short-lived socket token expired, the browser refreshed its session and rejoined, and the next committed task appeared.

**Acceptance and verification.** Network recovery restores the correct board. Unauthorized actors receive zero project updates after revocation. Rejected writes generate no success event. Run focused Socket.IO and browser regressions.

## SO-03 · Route committed changes to the right views

**Flows.** E08–E09 · Project-wide and planning views refresh when relevant changes arrive.

**Depends on.** SO-01. Coordinate with FE-03. **Scope.** Small.

- [x] Deliver off-board task changes and planning-only revisions on the project room with the existing project ID, stable event ID, event type, and version where available.
- [x] Forward the event or revision to the affected views. The recorded E08–E09 browser checks confirmed that off-board task edits and planning-only sprint changes refresh a second session while its selected board stays unchanged. [FE-03](frontend.md#fe-03--refresh-productivity-and-planning-across-boards) · [E2E evidence](../todo.md#releases-24--feature-coverage)

**Acceptance and verification.** An off-board task change and a planning-only event refresh the appropriate views. Duplicate or out-of-project events leave UI state consistent. Run the paired FE-03 browser cases.

## SO-04 · Keep live events consistent with durable delivery

**Flow.** E11 · A client receives a committed change signal while the webhook worker can recover independently.

**Depends on.** DB-02, SO-02. **Scope.** Small.

- [x] Use the persisted event ID when publishing the corresponding live change after commit. Verify a rolled-back write never publishes success. Keep scoped REST refetch as the recovery path for missed socket events.
- [x] Verify local delivery with the current topology of one Fastify API process, one in-memory Socket.IO adapter, and MongoDB-backed webhook dispatch.
- [x] Rehearse routing through a loopback proxy. REST health and board reads passed, Engine.IO rejected an unapproved origin, and an authenticated client upgraded from polling to WebSocket. A task created through the proxy reached the project room with the same event ID stored in MongoDB.
- [ ] **Blocked.** The project has no staging target. Confirm the target API replica count and `API_BIND_ADDRESS`. Through the deployed ingress, verify REST, Socket.IO polling and WebSocket upgrade, and confirm a committed change reaches an authorized client with the persisted event ID. For multiple API instances, verify the shared adapter and polling affinity, then demonstrate delivery across instances.

**Acceptance and verification.** Live and durable consumers use the same stable event ID. Restart or a repeated live event leaves the client consistent with persisted state.

## Local verification · 2026-12-04

All four existing Playwright specs passed twice on a disposable MongoDB replica set. Inline browser checks verified network recovery, a scoped REST refetch for work committed offline, project switching, and delivery after socket token refresh. Separate Socket.IO clients verified join denial, role demotion, membership removal, project isolation, and silence after a rejected task move.

## PRD follow-up tasks

### SO-05 — Reconcile scoped UI after access changes and retries

- [x] Reuse existing project change signals for BE-10 summaries and BE-11 labels. Overview refetches on the existing client revision and label edits use the versioned task update event.
- [x] Reconcile project permissions immediately when a workspace role changes. The server rechecks project access, sends a payload-free signal to sockets that retain access and disconnects sockets that lose it. The client refreshes scoped REST data. Chrome verifies Admin promotion and demotion without a manual reload.
- [ ] Cover duplicate/out-of-order events, a committed comment, membership removal while viewing a task and a stale rejected write. After reconnect, reconcile with REST and retain board/team filters. A removed client receives no further private events and old deep links produce safe unavailable feedback.
- [ ] Validate through the staging ingress under SO-04. Run multi-instance cases only if that is the chosen deployment topology.

**Local verification.** The tracked two-session Chrome journey covers live comment delivery, Viewer demotion, access removal and a denied old task link. Independent Socket.IO clients confirmed private-room denial, live comment and task changes, silence after a stale write, immediate disconnect on workspace removal, and denial of a removed actor's old task URL and next join.
