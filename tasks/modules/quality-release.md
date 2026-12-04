# Quality, security and release implementation plan

**Goal.** Close PRD §§9–11, 15 and 17 with reproducible acceptance and staging evidence.

**Architecture.** Use the existing verification scripts, fixture data and deployed health checks. Track gates in E12. Keep performance and capacity decisions tied to measurements on the intended release topology.

**Tech stack.** Node 24, Fastify, Vitest, Playwright, Prisma 6, MongoDB replica set and Socket.IO.

**Spec.** [Vynzo PRD](../../PRD/Vynzo_PRD.md) and [coverage map](../prd-coverage.md).

### QA-01 — Cover PRD journey and accessibility states

- [x] Map each §15 acceptance item to the tracked `frontend/tests/e2e/core.spec.ts`, `productivity.spec.ts`, `project-extensions.spec.ts` or focused fixture evidence. Identify uncovered cases before adding coverage. Preserve existing passing evidence.
- [ ] Run the core journey with owner, member and viewer roles at the UI-01 viewports. Include keyboard-only movement, focus return, direct/deleted links, expired session, responsive overflow and readable errors. Record responsive captures and browser/version used.
- [x] Run frontend lint, build, ordering checks and Playwright with the disposable replica-set URI. Record warnings and actual limits of each run.

### QA-02 — Validate authorization and consistency

- [ ] List trust boundaries for browser/REST, socket room, MongoDB, invite email and outbound hooks. Verify tenant isolation and role transitions across REST, totals, outbox recipients, files, audit and Socket.IO. Confirm credential handling, request limits and safe errors/logs using test credentials.
- [ ] Rehearse same-version task moves, stale planning revisions, rollback silence, repeated imports, notice deduplication and reconnect. Confirm eligible-team invariants and leaf totals across board/team changes. Record outcomes against BE-09–BE-12, DB-05–DB-07 and SO-05.

### QA-03 — Close staging and operational evidence

- [ ] Verify health, ingress polling and upgrade, configured replica count, actual role/email flows and controlled HTTPS webhook delivery. Inventory legacy session fields and rehearse board repair on the confirmed staging target. Record results under E12 and SO-04.
- [ ] Measure common board/list/overview latency and payload size with representative workspaces. Record p50/p95/p99 and dataset/concurrency. Derive production targets, availability expectations and recovery goals with the deployment owner before claiming an SLO.
- [ ] Verify request IDs, worker failures and authorization/validation logs are actionable and safe. Record deployment/recovery instructions and backout conditions. Adopt extra infrastructure only when deployment topology or measurements call for it.

### QA-04 — Prepare the demo and roadmap handoff

- [x] Update `README.md` and the existing flow and architecture docs with supported pages and roles, sample workspace/team/project setup, disposable test commands, and known limits. Provide demo data using synthetic names and environment-provided credentials.
- [x] Record Release 2–4 scope from §18 as implemented, partial, or deferred. Check calendar/list/saved views, sprint/backlog, milestone, dependency, timeline, capacity/workload, custom workflow/roles, recurrence, keys, audit and webhooks. Track advanced search, analytics and any fuller Gantt separately when scope is approved.

## Local acceptance evidence

| PRD §15 | Local evidence | Remaining coverage |
|---|---|---|
| Authentication and onboarding | Core Playwright registration and invitation journeys, focused sign-in and direct links, prior invalid-credential and session-rotation API checks in E03. | Repeat expiration and signed-out behavior in the full viewport matrix. |
| Workspace and project access | Core two-account invite flow, scoped image read, explicit manager grant and revocation, private Team Work/Overview denial and administrator constraints. | Staging invitation email, and a complete owner/member/viewer browser matrix. |
| Board and task operations | Tracked board and productivity journeys, board-order unit checks, legacy labels, duplicate label removal and label clearing, cross-team leaf and cursor fixtures. | Keyboard/focus, alternate-browser and broader responsive checks. |
| Realtime, comments and notifications | Tracked two-session board flow. Focused clients received committed comments and task edits, rejected a private join, and lost live and REST access after workspace removal. The worker recovered an expired claim, deduplicated retries, and excluded a removed recipient. | Deployed ingress and the full event/replay matrix. |
| General quality | Backend and frontend builds, 25 backend tests, three board-order checks, four browser journeys, Chrome at 390 px and 768 px for targeted views, and a safe missing-route page. | Complete light/dark capture, role/viewport accessibility matrix and staging performance numbers. |

## Delivery boundaries

Browser and REST share the session boundary. Socket.IO reauthorizes project joins and delivery and disconnects a removed workspace member. MongoDB stores activity and outbox work. Email and webhooks cross a separate delivery boundary. Use controlled destinations to confirm errors and receipts without logging credentials or private payloads. The current local verification used a single API process and a disposable MongoDB replica set. Deployment topology, ingress, SMTP/webhook delivery and representative production workload are still unverified.

## Roadmap inventory

| Release | Present in the working tree | Open |
|---|---|---|
| 2 · Productivity | Team Work, one-level subtasks, checklists, scoped attachments, mentions, due reminders, calendar and personal saved views. | Full role and state matrix. |
| 3 · Planning | Sprints, backlog, timeline, milestones, dependencies, workload/capacity and CSV. | Full visual and role checks. Advanced analytics and broader Gantt scope require a separate decision. |
| 4 · Extensibility | Custom boards and roles, scoped keys, webhooks, recurrence, primary-board task import and paginated workspace audit export. | Staging delivery and release evidence for the chosen topology. |
