# Quality, security and release implementation plan

**Goal.** Close PRD §§9–11, 15 and 17 with reproducible acceptance and staging evidence.

**Architecture.** Use the existing verification scripts, fixture data and deployed health checks. Track gates in E12. Keep performance and capacity decisions tied to measurements on the intended release topology.

**Tech stack.** Node 24, Fastify, Vitest, Playwright, Prisma 6, MongoDB replica set and Socket.IO.

**Spec.** [Vynzo PRD](../../PRD/Vynzo_PRD.md) and [coverage map](../prd-coverage.md).

### QA-01 — Cover PRD journey and accessibility states

- [x] Map each §15 acceptance item to the tracked `frontend/tests/e2e/core.spec.ts`, `productivity.spec.ts`, `project-extensions.spec.ts` or focused fixture evidence. Identify uncovered cases before adding coverage. Preserve existing passing evidence.
- [ ] Run the core journey with owner, member and viewer roles at the UI-01 viewports. Include keyboard-only movement, focus return, direct/deleted links, expired session, responsive overflow and readable errors. Record responsive captures and browser/version used.
- [x] Run frontend lint, build, ordering checks and Playwright with the disposable replica-set URI. Record warnings and actual limits of each run.
- [ ] Cover the PRD’s current major desktop browser requirement and responsive touch behavior. Use the [accessibility spec](../../docs/ACCESSIBILITY.md) for 320 px or 400% reflow, 200% zoom, screen-reader smoke, focus, contrast, target sizes and live announcements. Record which browser, input mode and assistive technology was exercised.

### QA-02 — Validate authorization and consistency

- [x] Document the browser/REST, Socket.IO, MongoDB, email and webhook boundaries in [delivery boundaries](#delivery-boundaries).
- [ ] Verify the full tenant-isolation and role-transition matrix across REST, totals, outbox recipients, files, audit and Socket.IO. Confirm credential handling, request limits and safe errors/logs using test credentials.
- [ ] Rehearse same-version task moves, stale planning revisions, rollback silence, repeated imports, notice deduplication and reconnect. Confirm eligible-team invariants and leaf totals across board/team changes. Record outcomes against BE-09–BE-12, DB-05–DB-07 and SO-05.
- [ ] Reconcile the [API security checklist](../../docs/SECURITY_PERMISSIONS.md#api-security-checklist) with route and integration evidence. Cover input validation, refresh rotation/reuse and logout, rate limits, upload validation, safe denial/error responses, and redaction across logs, Socket.IO, notices and exports. Record dependency audit results where available and link the evidence for tenant isolation.

### QA-03 — Close staging and operational evidence

- [ ] **Blocked.** The project has no staging target. Verify health, ingress polling and upgrade, configured replica count, actual role/email flows and controlled HTTPS webhook delivery. Inventory legacy session fields and rehearse board repair and the member naming migration on the confirmed staging target. Record results under E12, DB-09 and SO-04.
- [ ] Measure common board/list/overview latency and payload size with representative workspaces. Record p50/p95/p99 and dataset/concurrency. Derive production targets, availability expectations and recovery goals with the deployment owner before claiming an SLO.
- [ ] Verify request IDs, worker failures and authorization/validation logs are actionable and safe. Record deployment/recovery instructions and backout conditions. Adopt extra infrastructure only when deployment topology or measurements call for it.
- [ ] Record backup and restore evidence and operational ownership with the deployment owner. Verify how external delivery failures, exhausted retries and database or socket health issues are detected on the approved staging target. Keep provisioning and deployment automation under the [deployment hold](../../PRD/Vynzo_Technology_Stack.md#deployment-hold-boundary).

### QA-04 — Prepare the demo and roadmap handoff

- [x] Update `README.md` and the existing flow and architecture docs with supported pages and roles, sample workspace/team/project setup, disposable test commands, and known limits. Provide demo data using synthetic names and environment-provided credentials.
- [x] Record Release 2–4 scope from §18 as implemented, partial, or deferred. Check calendar/list/saved views, sprint/backlog, milestone, dependency, timeline, capacity/workload, custom workflow/roles, recurrence, keys, audit and webhooks. Track advanced search, analytics and any fuller Gantt separately when scope is approved.

### QA-05 — Make backend dependency installation reproducible

- [x] Track the [backend lockfile](../../backend/package-lock.json). Verified `npm ci` in a fresh directory and ran `npm run verify` with only that dependency tree against a disposable replica set.

### QA-06 — Reconcile release and sprint documentation

- [x] Update the sprint index and affected sprint files from the current implementation and acceptance evidence. Keep pending exit criteria open and link to their owning module tasks.
- [x] Update the root README’s Subtasks and Socket.IO status and replace its broken technology-stack link. Point readers to the current module backlog, release checks, clean install instructions and existing-database rollout steps. Verify the updated local links.
- [x] Reconcile the implementation plans, API guide, test strategy, accessibility guidance and frontend design references with the shipped stack. The manual API guide now matches the generated OpenAPI paths and methods it lists. Optional automation and future infrastructure remain tracked.

### QA-07 — Record evidence for each sprint and release gate

- [ ] Use the [acceptance index](../acceptance-index.md) to reconcile each source criterion with tracked tests, focused evidence or an open module task. Audit both PRD acceptance lists and the master release definition. Where evidence exists only in a temporary fixture, record how to rerun it or add tracked coverage for the critical regression.
- [ ] Update each sprint and release gate after reviewing its exit criteria and linked evidence. Keep R1–R4 sign-off open wherever required evidence or a product decision is still pending.

### QA-08 — Resolve remaining dependency advisories

- [x] Audit both lockfiles with `npm audit --omit=dev`. Update Vite to 8.1.6 and shadcn to 4.23.1, apply compatible transitive updates, and scope the existing backend `ws` 8.23.1 version to the frontend Engine.IO client. The npm frontend production-dependency audit reports zero advisories.
- [x] Apply the compatible `minimatch` update and scope the Effect 3.22.1 patch to Prisma tooling on the backend.
- [x] Use Mongoose 9.13.3 and its patched MongoDB driver. Pin Prisma CLI and Client to MongoDB-compatible 6.19.3 and override `deepmerge-ts` only under `@prisma/config`. The December 9 audit of both lockfiles with `npm audit --omit=dev` reported zero advisories. Prisma 6 is outside regular upstream support, so connector maintenance remains a release dependency.

## Local acceptance evidence

| PRD §15 | Local evidence | Remaining coverage |
|---|---|---|
| Authentication and onboarding | Core Playwright registration and invitation journeys, focused sign-in and direct links, prior invalid-credential and session-rotation API checks in E03. | Repeat expiration and signed-out behavior in the full viewport matrix. |
| Workspace and project access | Core two-account invite flow, scoped image read, explicit manager grant and revocation, private Team Work/Overview denial and administrator constraints. | Staging invitation email, and a complete owner/member/viewer browser matrix. |
| Board and task operations | Tracked board and productivity journeys, board-order unit checks, legacy labels, duplicate label removal and label clearing, cross-team leaf and cursor fixtures. | Keyboard/focus, alternate-browser and broader responsive checks. |
| Realtime, comments and notifications | Tracked two-session board flow. Focused clients received committed comments and task edits, rejected a private join, and lost live and REST access after workspace removal. The worker recovered an expired claim, deduplicated retries, and excluded a removed recipient. | Deployed ingress and the full event/replay matrix. |
| General quality | Backend and frontend builds, 25 backend tests, three board-order checks, four browser journeys, Chrome at 390 px and 768 px for targeted views, and a safe missing-route page. | Complete light/dark capture, role/viewport accessibility matrix and staging performance numbers. |

### December 5 implementation verification

- A fresh `npm ci` install passed all 28 Vitest tests across nine files, the backend build, generated OpenAPI, 24 Prisma mappings and the Prisma schema check. The MongoDB-dependent suites ran against a disposable replica set.
- Chrome 150.0.7871.125 and Brave 150.1.92.144 each passed all seven journeys. The shared board test restores focus after a rejected keyboard move and after a persisted cross-column move. It also verifies live comments, demotion to Viewer and removal while a task is open. The inbox case exercises keyboard retry and pagination at 320 px with dark and reduced-motion preferences.
- The follow-up MongoDB integration run used a multi-host connection string and verified permission checks when project demotion commits during a comment request. The focused Chrome board journey passed three consecutive runs after the focus follow-up. Board and Task List coverage now includes combined filters and clearing them.
- The frontend production build and three ordering tests passed. Lint reported zero errors and 19 pre-existing Fast Refresh warnings. React Doctor reported no diagnostics in 12 changed files. The final local run could not retrieve the remote score.
- On macOS 12, Playwright rejected both Firefox and WebKit installs. Independent browser engines, assistive technology, 200% zoom, contrast and the complete owner/member/viewer viewport matrix remain open.

### Follow-up implementation and remaining verification

Clean installs of both lockfiles passed the backend build, 28 backend tests, OpenAPI and all 24 Prisma collection mappings, Prisma validation, the frontend build and three existing ordering checks. The final Chrome run passed seven journeys after the dependency changes. Brave passed seven journeys on the same application code before the final scoped dependency overrides. Lint reported zero errors and 19 existing Fast Refresh warnings. React Doctor reported no new local diagnostics. No unit tests were added or changed.

| Module | Local evidence | Open verification |
|---|---|---|
| Account and invitations | Chrome retries invitation validation and verifies existing-account acceptance. The approved PRD records immediate entry and the shipped role policy. | Expired and wrong-account UI across roles and viewports, plus SMTP on staging. |
| Board and planning | Existing browser journeys cover board filter restoration after reload, saved unassigned filtering, persisted moves and planning operations. | Physical touch, independent browser engines, broader dashboard/read-only planning and archived/denied combinations. |
| Realtime and collaboration | Chrome covers workspace Admin promotion and demotion, closure of an open settings dialog, project Viewer demotion, live comments and old task links after removal. Activity history has cursor navigation and is checked at 320 px. | Deployed ingress, the broader replay/reconnect matrix, and complete activity-event evidence. |
| Browser accessibility | Chrome exercises keyboard retry and move focus, and scoped 320 px reflow. | Full screen-reader, zoom, contrast and responsive state matrix. |

## Delivery boundaries

Browser and REST share the session boundary. Socket.IO reauthorizes project joins and delivery and disconnects a removed workspace member. MongoDB stores activity and outbox work. Email and webhooks cross a separate delivery boundary. Use controlled destinations to confirm errors and receipts without logging credentials or private payloads. The current local verification used a single API process and a disposable MongoDB replica set. Deployment topology, ingress, SMTP/webhook delivery and representative production workload are still unverified.

## Roadmap inventory

| Release | Present in the working tree | Open |
|---|---|---|
| 2 · Productivity | Team Work, one-level subtasks, checklists, scoped attachments, mentions, due reminders, calendar and personal saved views. | Full role and state matrix. |
| 3 · Planning | Sprints, backlog, timeline, milestones, dependencies, workload/capacity and CSV. | Full visual and role checks. Advanced analytics and broader Gantt scope require a separate decision. |
| 4 · Extensibility | Custom boards and roles, scoped keys, webhooks, recurrence, primary-board task import and paginated workspace audit export. | Staging delivery and release evidence for the chosen topology. |
