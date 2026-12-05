# Vynzo end-to-end completion plan

## Scope and current state

The [PRD coverage map](prd-coverage.md) compares the current working tree with the product requirements. It is the starting point for new implementation work. The E01–E12 checklist remains the record of previously defined journeys and release evidence.

The [flow map](../docs/FLOW_SPRINT_IMPLEMENTATION_PLAN.md) and [E2E specification](../docs/E2E_FLOWS.md) define the product scope. The December 5 review of `9bd453d` confirmed that the React frontend and Fastify API cover the core board journey and expose collaboration, productivity, planning and integrations. Mongoose runs the API. Prisma 6 maintains the MongoDB schema mirror.

E01–E11 and the local portion of E12 are complete. The latest December 5 run passed 28 backend tests and seven Chrome journeys against a disposable MongoDB replica set. E12 release sign-off is blocked until a staging target is available for ingress, migration, invitation email, webhooks, and representative workloads. See the [to-do list](todo.md) for the recorded local checks.

## Module guides

| Module | Sub-stack | Owns |
|---|---|---|
| [Frontend](modules/frontend.md) | React 19, Vite, TanStack Router, Tailwind, shadcn/Base UI | Screens, API clients, view refresh, permission-aware controls, and browser behavior |
| [Backend](modules/backend.md) | Node 24, Fastify, Zod, Mongoose, OpenAPI, Vitest | HTTP contracts, authorization, alerts and activity, dashboard calculations, integrations, and workers |
| [Database](modules/database.md) | MongoDB replica set, Mongoose, Prisma 6 | Persistent models, atomic writes, indexes, backward compatibility, and legacy-data rehearsal |
| [Socket.IO](modules/socket.md) | Socket.IO on Fastify, socket.io-client in React | Connection lifecycle, project rooms, event delivery, and realtime refresh |
| [UI design](modules/ui-design.md) | Existing shadcn Base UI, Tailwind and Vynzo tokens | Page inventory, information hierarchy, responsive layouts, component patterns and states |
| [Quality and release](modules/quality-release.md) | Playwright, Vitest, MongoDB replica set and staging ingress | Acceptance evidence, permissions, performance, demo setup and release gates |

Use the [module-wise pending checklist](todo.md#pending-work-by-module) to find open work and the [acceptance index](acceptance-index.md) to trace it to the PRDs, sprints, flows and release gates. Record results in the owning module, then update the parent checklist when its acceptance checks pass.

## PRD implementation status

The latest work adds cursor-based inbox history, request correlation, safe workspace fetch retry, read-only Viewer comments, and keyboard focus restoration after moves. Signup grants immediate access, and the shipped role and membership policy governs this release. The follow-up adds recoverable invitation validation, board filter restoration, live workspace role reconciliation, activity history preservation and explicit planning states. The updated [to-do list](todo.md) records verified implementation and remaining staging, accessibility, and roadmap checks.

## Delivery order

| Order | Work | Owning modules | Evidence needed to close |
|---|---|---|---|
| 1 · Local implementation | Completed the clean backend install, route retry regression, synthetic member migration, signup and inbox changes, and sprint and README reconciliation. | QA-05–QA-06, FE-11, DB-09, BE-15, BE-16 | The module checklists record passing evidence and keep remaining policy and staging work open. |
| 2 · Complete core acceptance | Exercise account and invitation states, permissions, Board/Overview/Team Work, search, inbox/activity and scoped realtime recovery. Use UI-01 as the viewport and theme baseline and apply the agreed account and inbox behavior. | FE-05, FE-08, FE-09, FE-12, BE-12, BE-15, BE-16, SO-05, UI-01–UI-05, UI-07, QA-01, QA-02 | Owner/member/viewer journeys, keyboard and responsive evidence, consistency checks for writes and notices, and denial of old links and live updates after revocation. |
| 3 · Staging sign-off blocked | Confirm the database target and ingress topology when staging is available. Rehearse legacy data handling, verify delivery channels, and capture read-path and operational evidence. Start staging preparation in parallel once the target is available. | E12, DB-09, SO-04, BE-13, QA-03 | Staging migration and cleanup results, REST and Socket.IO delivery, SMTP and webhook receipts, read measurements and request correlation. Include cross-instance delivery if multiple API instances are deployed. |
| 4 · Finish roadmap acceptance | Exercise the implemented productivity, planning and integration states using the existing roadmap inventory. | FE-10, UI-06, QA-04, QA-07 | Record loading, empty, denied, success and failure outcomes. Review each release gate and keep proposed roadmap scope pending a product decision. |
| Parallel · Dependency remediation | Track the remaining transport and schema-tooling advisories. | QA-08 | Repeat the audit after a compatible dependency fix. Verify the browser transport, backend build and MongoDB schema tooling. |

## Implementation decisions

- Keep the current Vite and TanStack Router frontend and the Fastify API. Reuse scoped project and workspace services for authorization and existing shadcn components for controls and feedback.
- Use a disposable MongoDB replica set for transaction and concurrency tests. Exercise legacy repairs against fixtures and confirm Mongoose and Prisma target the same database before any shared schema operation.
- Socket.IO rooms currently run in one API process. Verify this topology for the release. A shared adapter and multi-instance delivery tests are prerequisites if deployment uses multiple API instances.
- Local invitations use link delivery. Verify actual email and outbound HTTPS webhooks against controlled test receivers. Keep credentials out of the repository and out of browser reports.

## Verification

Use Node 24. Run `npm run verify` and `npm run db:check` from `backend/`. Set `VYNZO_TEST_MONGODB_URI` to the disposable replica set when running backend integration tests so they execute. Run `npm run lint`, `npm run build`, `node --test tests/board-order.test.ts`, and `npm run test:e2e` from `frontend/`. The [Playwright configuration](../frontend/playwright.config.ts) starts the frontend and API around a local replica set, with an optional `VYNZO_CHROME_PATH` for an installed browser. Run Prisma validation separately.

Update the evidence and checkboxes in [the to-do list](todo.md) as each gate clears. A passing focused test covers its own flow. Release sign-off also requires the remaining acceptance checks in that release.
