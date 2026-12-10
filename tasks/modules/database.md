# Database tasks

**Stack.** MongoDB replica set, Mongoose models at runtime, Prisma 6 schema mirror, and Vitest integration tests. Use disposable databases for transactions and fixtures. Compare the runtime and Prisma targets before running schema operations. Measure lookup and queue queries on representative fixtures before adding performance indexes.

- [x] Document connection setup, the purpose of all 24 collections, and the end-to-end data flows in the [database reference](../../docs/DATABASE.md). Verify the inventory against the Prisma schema.

## Setup and rollout

For a database created before the member rename, complete [DB-09](#db-09--rehearse-the-member-naming-migration) before Prisma setup, seeding, or starting the updated API and workers.

1. Use Node 24 and point `MONGODB_URI` at a MongoDB replica set. If you set a separate `DATABASE_URL`, confirm both URLs name the same database. Run `npm run prisma:setup` from `backend/` to validate the schema, apply additive Prisma changes, initialize runtime indexes, and generate the client. Run `npm run db:seed` on a fresh development database, or pass `-- --roles-only` on shared databases. API startup also initializes the inbox, outbox, receipt, and recurrence models before worker startup.
2. Deploy the API and worker together. Committed project events are published to the live channel and queued for webhook delivery. Workers lease the pending outbox records for two minutes. Finished records and delivery receipts expire after seven days. Receivers can deduplicate retries using the stable `X-Vynzo-Event` header.
3. Read a representative legacy project board twice on staging. The first read repairs missing primary-board metadata. Check that task IDs, column IDs, positions, and secondary boards are preserved on subsequent reads.
4. Run `node --import tsx scripts/maintenance/clean-legacy-sessions.ts` from `backend/` for credential field counts. After reviewing the target and counts, add `--apply <database-name>` and repeat the dry run to confirm both raw field counts reach zero. The command preserves hashed refresh sessions. Users whose older sessions require reauthentication can sign in to issue new credentials.

### Deployment checks still open

- [ ] Verify setup and legacy board handling on the intended staging replica set before rollout.
- [ ] Inventory legacy session fields on the deployment target. Apply the cleanup if the inventory finds raw fields.
- [ ] Complete DB-09 before updating an existing database.

The current application needs one MongoDB replica set. Setup initializes the outbox and its indexes in the same database as the rest of the application. DB-01 through DB-04 have passed on disposable replicas.

The December 4 release rehearsal found one synthetic legacy session with both raw fields. The first dry run changed zero records, the guarded cleanup changed one, and the final dry run reported zero raw fields. The integration suite also verified legacy board repair and active refresh rotation.

## DB-01 · Store workspace invitation notices alongside task notices

**Flow.** E06 · Persist a notification that belongs to a workspace invitation and has no task.

**Depends on.** Notice contract agreed with BE-01. **Scope.** Medium.

- [x] Extend the notification model in [collaboration.schema.ts](../../backend/src/schemas/collections/collaboration.schema.ts) and mirror the change in [schema.prisma](../../backend/prisma/schema.prisma). Require the fields appropriate to each notice kind.
- [x] Read existing task notifications with a backward-compatible default. Preserve the current recipient and event deduplication semantics. Add an index only if needed for a constraint or justified by a measured read.
- [x] Test reading an existing task document, inserting a workspace invitation without a task, and writing the same recipient/event twice.

**Acceptance and verification.** Existing task notifications remain readable, both notice kinds persist, and duplicate writes yield one logical notice. Run the focused replica-set test, `npm run db:check`, and `npm run prisma:validate`.

## DB-02 · Persist events with their domain mutations

**Flow.** E11 · A committed action has a durable event record even if the API stops before webhook work begins.

**Depends on.** Event contract agreed with BE-06 and SO-04. **Scope.** Medium per mutation family. Start with a task mutation, then extend to every mutation that produces a supported webhook event.

- [x] Add a MongoDB outbox model, which stores committed events pending delivery. Define stable event IDs, project/workspace scope, the event payload, and worker claim state. Mirror the collection in Prisma and enforce uniqueness for event IDs.
- [x] Write the outbox record using the same Mongoose session as the domain mutation. Reuse the existing transaction boundaries in the relevant controllers. Keep the event ID stable across transaction retries.
- [x] Implement an atomic worker claim with an expiry so another worker can resume abandoned work. Keep webhook receipt uniqueness at the target and event level.

**Acceptance and verification.** An aborted transaction leaves neither change nor event. A committed mutation leaves one event after restart. An expired claim can be retried without creating duplicate receipts. Prove these cases using a disposable replica set.

## DB-03 · Make recurrence cancellation and generation agree

**Flow.** E11 · A cancelled schedule cannot create a task after cancellation commits.

**Depends on.** The current recurring task schema and domain transaction support. **Scope.** Medium.

- [x] In [integration.controller.ts](../../backend/src/controllers/integration.controller.ts), use the current schedule state and a unique claim marker or revision as a conditional write in the same transaction as task creation and advancing the schedule.
- [x] Keep deterministic occurrence IDs. Recheck current creator and project access plus target board, team, and column eligibility. Define a clear halted state for permanent invalidation.
- [x] Add a controlled race test. Pause generation after claim, commit cancellation, then resume. Also exercise restart around a committed occurrence and two workers claiming the same due schedule.

**Acceptance and verification.** Cancellation that commits first prevents task creation. An occurrence that commits first generates one task. Restart or competing workers do not generate a duplicate.

## DB-04 · Rehearse legacy data handling

**Flow.** E12 · Existing board and session records can be handled safely during rollout.

**Depends on.** Final schema and index changes. **Scope.** Medium.

- [x] Restore representative legacy fixtures into a disposable database. Run legacy board repair twice and compare board IDs, column IDs, task IDs, ordering, and counts before and after.
- [x] Inventory legacy raw session credential fields using counts and field presence on the test copy. Verify the proposed cleanup against active session rotation and rollback or recovery behavior. Keep credential values out of evidence.
- [x] Run collection-mapping and Prisma validation checks. Compare required live index definitions with the test schema, and record any initialization or migration steps for deployment.

**Acceptance and verification.** Repair is repeatable and preserves work. Session cleanup has a tested recovery path. Collection mappings, schema validation, and expected indexes agree on the test database.


## Verification record · 2026-12-03

The backend build, all 25 Vitest tests, and the OpenAPI check passed with `npm run verify`. All four Playwright journeys passed against a fresh replica-set database, including the invitation inbox. Frontend build and the three board-order tests passed. Frontend lint reported zero errors and 19 existing warnings.

- **DB-01.** The replica-set API test reads a legacy task notice and an invitation notice together. Resend retains one inbox record, a different account cannot read it, and accepting the invitation removes the pending notice. The browser journey verified mark-as-read across reload and acceptance through the invitation link.
- **DB-02.** The integration test forces an outbox insert failure and checks that neither the task nor a live event survives. A committed task and event survive reconnect. The worker reclaims an expired lease and keeps one receipt per hook and event. A loopback HTTPS receiver verified retry signatures and the stable ID after a lost acknowledgement. On 4,000 synthetic records, MongoDB examined one index key and one document with the claim index, compared with 4,000 documents with a collection scan. A generated Prisma client read the same collection.
- **DB-03.** The integration test cancels a schedule after the worker claims it and verifies that no task or event is created. Competing workers produce one occurrence and event. An existing legacy occurrence advances without duplication, and invalid targets halt with a persisted reason.
- **DB-04.** The board fixture preserves secondary-board ownership, task and column IDs, ordering, and counts across two reads. The session fixture proves dry-run counts, idempotent cleanup, active refresh rotation, and new sessions after sign-in. `npm run prisma:setup` passed twice on the disposable replica set, with all 24 collections mapped and the runtime indexes checked in the integration suite. Role seeding now waits for collection initialization on a fresh database.

A fresh replica-set recheck passed all 25 backend tests, Prisma setup, and the invitation inbox journey. Two independent recurrence worker processes produced one task, one outbox event, and one schedule advance.

The extensions journey previously timed out after MongoDB persisted a move to Review. A delayed-response regression test confirmed that the successful response reopened the closed task sheet. The fix keeps it closed and the test verifies the task in Review after reloading the page. All four Playwright journeys passed on a fresh replica set with that regression check in place.

An earlier full browser run passed three of four journeys. The invited member’s board timed out and passed on an isolated retry. MongoDB held the accepted invitation, both active memberships, and all four primary board columns from the timed-out run. The broader reconnect and revocation checks remain in [E05](../todo.md#release-1--core-and-collaboration).

The final local check ran Prisma 6.19.3 setup, role seeding, backend verification, and Playwright in order against a fresh replica set. Setup verified all 24 collection mappings and initialized the runtime indexes. Prisma read back all five seeded roles. All 25 backend tests and all four browser journeys passed in the full run.

## PRD follow-up tasks

### DB-05 — Preserve existing task labels

- [x] Compare `backend/src/schemas/collections/task.schema.ts` with `backend/prisma/schema.prisma`. Verify the existing array and normalize missing legacy values at read time. Add a backfill only if fixture results require it.
- [x] Run `npm run db:check` and `npm run prisma:validate`. Verify missing values, empty arrays, and existing labels through the BE-11 CRUD fixture on a replica set.

### DB-06 — Make notice retry durable when needed

- [x] Determine which project notice consumers rely on process-local callbacks. Reuse the committed outbox with an independent notice completion checkpoint if retry is missing. Preserve webhook progress, existing invitation writes and the recipient/event unique index.
- [x] Rehearse rollback, worker restart before/after notice write, lease expiry and concurrent workers. One committed matching event produces one notice, and a disabled recipient gets none.

### DB-07 — Measure project overview and team work queries

- [x] Seed cross-team subtasks, archived tasks, multiple boards and hidden projects at representative volume. Capture MongoDB query plans for BE-10 and BE-13 before choosing indexes. Prefer existing project/team/date keys when they meet measured bounds.
- [x] Verify deterministic pagination and status/leaf counts. Run `npm run db:check` when schemas or mappings change. Repeat queries after any index change and record examined versus returned rows.

### DB-08 — Plan optional workspace image persistence

- [x] After BE-14 confirms image scope, document the stored reference, access boundary, replace/remove behavior and cleanup. Rehearse with a legacy workspace that has no image and a failed replacement that must preserve the old one.


**PRD local evidence.** The 115-task scoped query examined and returned 115 records using the current indexes. A cross-team fixture excluded parent and archived-board counts, distinguished matching column names, and traversed 114 team rows in three cursor pages. A legacy task without labels read as an empty array. No staging workload measurements have been recorded.

### DB-09 — Rehearse the member naming migration

- [x] Preview, apply, preview again and reapply on generated pre-rename data in a disposable database. The tracked test checks account IDs, hashed credentials, sessions, membership and team references, saved views, pending notice recipients and outbox state. A populated target with a legacy source still present is rejected before applying changes. Verified with a multi-host connection string. [Database integration test](../../backend/src/controllers/database.integration.test.ts)
- [ ] **Blocked.** The project has no staging target. Once available, follow the [member migration runbook](../../docs/DATABASE.md#member-naming-migration). Record the backup, write pause, migration and schema setup results, and coordinate the frontend/API/worker rollout with QA-03. Verify sign-in, session refresh, workspace access, and notifications before resuming traffic.
