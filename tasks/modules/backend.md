# Backend tasks

**Stack.** Node 24, TypeScript, Fastify, Zod, Mongoose, Vitest, and generated OpenAPI. Keep authorization in the API. Database models and worker transaction boundaries are tracked in [Database](database.md).

## BE-01 · Send typed workspace invitation notices

**Flow.** E06 · Deliver an in-app notice to the intended existing account. Keep the email or invitation-link flow for recipients without an account.

**Depends on.** DB-01. Agree on the notice shape with FE-01 before wiring either side. **Scope.** Medium.

- [x] Extend the notice contract in [collaboration.controller.ts](../../backend/src/controllers/collaboration.controller.ts) and [collaboration.routes.ts](../../backend/src/routes/collaboration.routes.ts). Use a discriminator for task and workspace invitation notices. Preserve existing task notice behavior.
- [x] Add notice creation to the appropriate committed invitation path in [workspace.controller.ts](../../backend/src/controllers/workspace.controller.ts). Use a stable invitation event ID and the existing per-recipient deduplication rule. Handle resend according to the same idempotency contract.
- [x] Scope pending invitation notices to the intended account. Before exposing an action, check invitation state and identity. Keep raw invitation and refresh credentials out of the notice payload and logs.

**Acceptance and verification.** Existing invitee sees one usable notice. Another account sees none. Revoked, expired, or already-used invites cannot be acted on from the inbox. Test recipient lookup, repeated delivery, and the existing task notice paths with Vitest and MongoDB.

## BE-02 · Return safe context for project activity

**Flow.** E06 · Project members can understand who acted on a resource.

**Depends on.** Existing project and activity authorization. **Scope.** Small.

- [x] Return scoped actor and resource labels with stable pagination and generic fallbacks in [collaboration.controller.ts](../../backend/src/controllers/collaboration.controller.ts). Project activity commits with the mutation and outbox record before Socket.IO delivery.
- [x] Verify notification read scope and resend deduplication. The intended recipient can mark the notice read, another account receives 404, and resend keeps a single notice. [API integration coverage](../../backend/src/controllers/database.integration.test.ts)
- [x] Verify comment CRUD, author-only edits and deletes, unique activity entries, and removed-member denial with inline HTTP checks. The activity response also falls back to generic labels if a bulk label lookup fails.

**Acceptance and verification.** Inline HTTP checks passed for readable scoped labels, deleted-resource fallback, and removed-member denial.

## BE-03 · Return consistent dashboard counts

**Flow.** E07 · Dashboard totals agree with visible project work.

**Depends on.** Existing project/task scope. **Scope.** Medium.

- [x] Return `statusBuckets` by project, board, and column ID. Count visible leaf tasks on active boards and preserve the existing dashboard response fields.
- [x] Return `overdueCount` and `dueDateCutoff`. The dashboard accepts an optional `today=YYYY-MM-DD` calendar date and defaults to the UTC date. A task is overdue when its due date is earlier than the cutoff and its column is open.
- [x] Verify scoped totals, distinct same-name columns, legacy board repair, and the date cutoff with a fixed-date inline fixture.

**Acceptance and verification.** Inline fixture totals reconciled by status. Private, archived, and deleted work outside the actor’s scope contributed zero.

## BE-04 · Verify workspace audit and scoped API keys

**Flow.** E10 · Export workspace history and read a project through a scoped key.

**Depends on.** Existing audit and API key routes. **Scope.** Small.

- [x] Verify owner and admin audit access on an empty workspace and one with workspace and archived-project activity. Verify denial for regular members and outsiders.
- [x] Verify that a key reads only its issuing project and is denied after revocation or issuer demotion. Audit responses return at most 1,000 events per page. Follow the `Link` header with `rel="next"` for older events.

**Acceptance and verification.** Inline API checks passed for manager export from an empty workspace, unauthorized requests, and revoked keys.

## BE-05 · Define the project transfer contract

**Flow.** E10 · A manager can tell which export can be restored and safely retry an import.

**Depends on.** The transfer scope confirmed against the product spec. **Scope.** Medium.

- [x] Document the primary-board import subset in the export metadata and OpenAPI. The full `boards` array is a project snapshot. Submit the top-level `tasks` array as `{ "tasks": [...] }`, up to 100 rows per request, with valid destination team and primary-board column IDs.
- [x] Verify partial and concurrent retries, manager authorization, and wrong-board rejection. The same actor can retry the same ordered rows without creating duplicate tasks. The recurrence API requires an active project team and a primary-board column.

**Acceptance and verification.** The documented export/import subset round-trips into its supported destination. Invalid scope is rejected and retrying a supported import does not duplicate tasks. Use multi-board MongoDB fixtures.

## BE-06 · Deliver committed webhook events

**Flow.** E11 · A signed webhook can still be delivered after an API restart.

**Depends on.** DB-02 durable committed events. **Scope.** Medium.

- [x] Consume pending events through the existing worker in [integration.controller.ts](../../backend/src/controllers/integration.controller.ts). Deduplicate each target using its webhook ID and the stable event ID. Reuse bounded retries and timeouts and record the terminal delivery result.
- [x] Verify with a controlled HTTPS receiver. The worker delivered a committed event after reconnecting to the database. The receiver accepted the first request and closed the connection before acknowledging it. The retry carried the same event ID, had a valid signature, and reused the same delivery receipt.

**Acceptance and verification.** Only committed events are eligible. Restart retries retain the event ID, failed deliveries surface a final status, and duplicate deliveries have a stable deduplication key.

## BE-07 · Refresh the invitation resend OpenAPI contract

**Flow.** E12 · The published contract describes the committed resend response.

**Depends on.** Current resend endpoint shape. **Scope.** Small. Can start in parallel with SO-01.

- [x] Run `npm run openapi:generate` in `backend/`, inspect the generated invitation resend schema, and run `npm run openapi:check`. Repeat after other API contract changes land.

**Acceptance and verification.** The generated resend response includes the intended fields, and the check passes on the final checkout.

## BE-08 · Verify productivity and planning rules on persisted data

**Flows.** E08–E09 · Permissions, scheduling, and reporting stay correct after membership and planning changes.

**Depends on.** SO-02 for live access scenarios. Coordinate browser coverage with FE-03. **Scope.** Medium. Run productivity and planning as separate focused test groups.

- [x] Verify one-level subtask limits, checklist persistence, wrong-task attachment denial, personal saved-view isolation, and stale planning revision rejection in the [productivity integration tests](../../backend/src/controllers/productivity.integration.test.ts). The [planning rule tests](../../backend/src/controllers/planning.rules.test.ts) cover dependency-cycle rejection and ordering during sprint moves.
- [x] Verify attachment access after membership removal, mention recipient scope, and reminder deduplication after reassignment with inline API and MongoDB checks.
- [x] Verify persisted sprint ordering, milestone and timeline dates, and workload and capacity totals. The authorized `/api/v1/projects/:projectId/planning/workload` and `/api/v1/projects/:projectId/planning/workload.csv` routes share the same leaf-task calculation and accept an optional `sprint_id`.

**Acceptance and verification.** Revoked actors cannot access files or receive new notices. An eligible assignee receives one reminder per due occurrence. Two planning writes from the same revision cannot silently overwrite each other. The report and CSV match the fixture totals. Run the focused suites with `VYNZO_TEST_MONGODB_URI`.

## Backend verification · 2026-12-04

The backend build, 25 existing tests, generated OpenAPI check, and mapping check for 24 collections passed on a disposable replica set. Inline HTTP and Socket.IO checks covered the new contracts and authorization scenarios. All four existing browser specs passed twice after the listener fix.

The final backend recheck passed `npm run verify` with all 25 tests across 9 files, `npm run db:check` with 24 mappings, and `npm run prisma:validate`. The MongoDB integration suites ran against a fresh replica set. BE-01–BE-08 are complete locally. Release verification still depends on the [Socket.IO deployment check](socket.md#so-04--keep-live-events-consistent-with-durable-delivery) and [staging database checks](database.md).
