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

## PRD follow-up tasks

See [PRD coverage](../prd-coverage.md). Use existing Fastify prehandlers, Zod inputs and response envelopes. Verify each route with a disposable replica set and run `npm run verify` from `backend/`.

### BE-09 — Resolve workspace and project role policy

- [x] Compare PRD §3.3 with `createProject` in `backend/src/controllers/domain.controller.ts` and frontend `workspace-permissions.ts`. Record the approved behavior for project managers, owner-only actions, self-promotion and the last owner.
- [x] Apply the same approved capability rules to API and frontend controls via FE-05. Verify direct requests for owner, admin, project manager, member, viewer and outsider, plus live demotion via SO-05. Retain deny-by-default pending a decision.

### BE-10 — Provide scoped project and team work summaries

- [x] Add read routes in `backend/src/routes/domain.routes.ts` for `GET /api/v1/projects/:projectId/overview` and `GET /api/v1/workspaces/:workspaceId/teams/:teamId/work`. The overview returns project metadata, counts per board/column, leaf completion, bounded overdue/recent task lists and an activity preview. Team work returns authorized task rows, parent context and completed/total leaf counts, with status, assignee and due-state filters.
- [x] Reuse project access checks and dashboard/workload counting rules in the domain and collaboration controllers. Include board IDs for deep links. Query the actor’s accessible projects before aggregating team tasks or returning identifiers. Paginate the team list with a stable cursor.
- [x] Verify empty data, due-today exclusion from overdue, equally named columns, cross-team subtasks, archived work and hidden projects. Regenerate OpenAPI. Consumers are FE-06 and FE-07. Query/index evidence is DB-07.

### BE-11 — Expose task labels

- [x] Extend create/patch Task input and returned task shape in `backend/src/routes/domain.routes.ts`. Use the existing string-array field. Omitted patch keeps existing labels; an explicit empty array clears them. Normalize trim and duplicate values, agree bounded lengths/counts before exposing the contract, and leave ordering and ownership untouched.
- [x] Write through the existing versioned mutation and activity/outbox transaction in `domain.controller.ts`. Verify label persistence, stale-write conflict, viewer denial and one committed event. Regenerate OpenAPI. Coordinate DB-05 and FE-08.

### BE-12 — Complete activity and notice delivery

- [x] Use distinct assignment and move notices. Deliver one notice when a task description mentions the assignee or a comment mentions a participant who would already receive a notice. Integration tests exercise persisted delivery and an edit that retains the comment mention.
- [x] Save invitation activity in the same transaction as creation, resend, revocation, activation and acceptance. Integration tests verify that a failed activity write rolls back the invitation and inbox notice or preserves the original invitation and membership state.
- [x] Build the event matrix for PRD §§5.12–5.13 from workspace, domain and collaboration controllers. Trace project creation, invitation lifecycle, membership changes, comment activity, assignment and relevant changes to assigned tasks. Add missing records through existing transaction boundaries. Never include raw invitation/session credentials in activity.
- [x] Keep the stable event ID and per-recipient uniqueness. Coordinate DB-06 to retry notice creation after commit without blocking a successful task action. Recheck recipient access at delivery and linked-resource open. Preserve existing inbox item types and same-user mark-read scope.
- [ ] Verify each added event, no record after rollback, retry without duplicate, delivery after restart, and revoked-user denial. Update OpenAPI if the response changes.

Comment writes now check task access inside the transaction and use the same lock as project role changes. The MongoDB integration fixture confirms that a comment started before a demotion is denied when the demotion commits first. [Domain integration tests](../../backend/src/controllers/domain.integration.test.ts)

### BE-13 — Verify bounded and observable read paths

- [x] Inventory project, task, activity, inbox and planning reads. Document defaults and caps and identify full snapshots that need workload measurements. Coordinate with DB-07 before changing queries or indexes. Preserve full-board reconciliation.
- [x] Expose the server-generated `X-Request-Id` on responses and through CORS. The frontend preserves it on `ApiError`. A local validation response and its log diagnostic shared the same server-generated ID. [API contract](../../docs/API_CONTRACT.md)
- [ ] Record representative staging request counts, response sizes and latency. Confirm health, authorization and validation failures can be distinguished without logging credentials or private content. Use the release gate in QA-03.

**Local read measurements.** Fastify injection on a disposable MongoDB replica set, using one project with 120 tasks and 30 sequential requests per surface. Figures are local milliseconds and uncompressed response bytes.

| Surface | p50 | p95 | p99 | Bytes |
|---|---:|---:|---:|---:|
| Dashboard | 11.9 | 17.2 | 170.4 | 9,651 |
| Board | 10.5 | 12.5 | 15.1 | 68,721 |
| Overview | 9.3 | 11.7 | 15.0 | 6,446 |
| Tasks | 9.3 | 10.3 | 11.6 | 67,296 |
| Planning | 11.8 | 14.4 | 32.2 | 46,229 |

### BE-14 — Close optional workspace and team metadata gaps

- [x] Verify team description on create and edit through `domain.routes.ts` and `workspace-team-settings.tsx`. Use the existing description field where available and return it in the scoped team response.
- [x] Confirm the workspace image storage and access policy before adding an image contract. Record that decision in the plan. If included, verify types, size limits, update/remove, and cross-workspace read denial with DB-08 and FE-05.

**PRD local read bounds.** Overview returns ten overdue tasks, ten recent tasks and five activity entries. Team Work returns 50 task rows per cursor page. Activity returns 50 entries, inbox 100 and workspace audit up to 1,000 per page. Board and planning reads remain scoped snapshots for reconciliation. Their production volume, payload size and latency still need staging measurements. The error logs carry Fastify request IDs and redact session credentials.

### BE-15 — Resolve account and role requirements across the two PRDs

- [x] Retain the shipped role and membership rules where the PRDs differ. The [approved policy](../../docs/SECURITY_PERMISSIONS.md#current-workspace-and-project-rules) covers owner rights, Admin and Member vocabulary, standalone and project team eligibility, assignment and invited profile completion.
- [x] Record approved dispositions for [OQ-01–OQ-10](../../PRD/workspace_project_team_task_prd.md#14-open-questions-and-decisions-required), including the acceptance criteria affected by immediate signup, team membership, and optional individual assignment.
- [ ] Confirm whether self-service password recovery belongs in a future release. The PRD calls for protecting recovery but provides no scoped recovery journey or acceptance criteria.
- [x] Keep immediate signup access as approved for this release. The old verification URL now redirects, and the workspace/project PRD records the decision. [Release requirement](../../PRD/workspace_project_team_task_prd.md)

### BE-16 — Resolve inbox history pagination

- [x] Implement the [PRD history pagination requirement](../../PRD/Vynzo_PRD.md#1315-scalability-strategy) with an indexed, exclusive ObjectId cursor. Keep the array response and expose the next page through the HTTP `Link` header. The integration fixture reaches older authorized notices across a fully filtered page. [Database integration test](../../backend/src/controllers/database.integration.test.ts)
