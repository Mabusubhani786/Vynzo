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

- [ ] Extend the activity read in [collaboration.controller.ts](../../backend/src/controllers/collaboration.controller.ts) to return safe display summaries for actor and resource where current access permits them. Resolve labels in batches where needed and keep pagination stable. Define a generic fallback for unavailable targets.
- [x] Verify notification read scope and resend deduplication. The intended recipient can mark the notice read, another account receives 404, and resend keeps a single notice. [API integration coverage](../../backend/src/controllers/database.integration.test.ts)
- [ ] Verify comment author permissions and duplicate activity event handling alongside the activity flow. Bulk lookup failures must leave an understandable UI state.

**Acceptance and verification.** A scoped activity response has readable actor and resource context. Member removal or resource deletion never exposes inaccessible details. Add a focused read-contract and authorization test.

## BE-03 · Return consistent dashboard counts

**Flow.** E07 · Dashboard totals agree with visible project work.

**Depends on.** Existing project/task scope. **Scope.** Medium.

- [ ] Define the status bucket contract with FE-02. In [collaboration.controller.ts](../../backend/src/controllers/collaboration.controller.ts), derive totals from accessible active boards and leaf tasks, using workflow column IDs to avoid merging distinct custom columns accidentally.
- [ ] Use one documented date-only cutoff consistent with board and planning filters. Add a fixed clock to the focused test and cover due today, yesterday, completed, and undated tasks.
- [ ] Use a fixture with a parent, subtasks, custom columns, a second workspace, and a private project. Check project, role, and task filtering before aggregation.

**Acceptance and verification.** The fixture totals reconcile by status and match visible tasks. Inaccessible work contributes zero. Run focused Vitest coverage against the disposable replica set.

## BE-04 · Verify workspace audit and scoped API keys

**Flow.** E10 · Export workspace history and read a project through a scoped key.

**Depends on.** Existing audit and API key routes. **Scope.** Small.

- [ ] Exercise [integration.routes.ts](../../backend/src/routes/integration.routes.ts) and [integration.controller.ts](../../backend/src/controllers/integration.controller.ts) with an empty workspace and workspace activity. Keep the authorization check at the workspace level.
- [ ] Verify a scoped key reads its project only, revoked keys stop working, and audit export excludes activity outside the caller’s scope. Make the current export limit explicit and use pagination if the required audit scope exceeds that limit.

**Acceptance and verification.** An eligible workspace manager can export without a project. Unauthorized users and revoked keys receive a denial. Run focused API integration tests.

## BE-05 · Define the project transfer contract

**Flow.** E10 · A manager can tell which export can be restored and safely retry an import.

**Depends on.** The transfer scope confirmed against the product spec. **Scope.** Medium.

- [ ] Compare [integration.controller.ts](../../backend/src/controllers/integration.controller.ts) export fields and boards with the accepted import schema in [integration.routes.ts](../../backend/src/routes/integration.routes.ts). Document the supported format. If all-board restore is required, map boards, columns, and teams to eligible destinations and preserve the agreed fields. Otherwise label the primary-board import format and reject unsupported input clearly.
- [ ] Verify retries, partial failures, and access rules. Confirm recurring schedule board scope separately and reflect it in the API and UI.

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
- [ ] Verify attachment access after membership removal, mention recipient scope, and reminder deduplication after reassignment. Inspect persisted notices after running the reminder pass twice.
- [ ] Verify persisted sprint ordering, milestone and timeline dates, and workload and capacity totals. Compare the scoped CSV with the authorized report for a known fixture.

**Acceptance and verification.** Revoked actors cannot access files or receive new notices. An eligible assignee receives one reminder per due occurrence. Two planning writes from the same revision cannot silently overwrite each other. The report and CSV match the fixture totals. Run the focused suites with `VYNZO_TEST_MONGODB_URI`.
