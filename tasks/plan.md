# Vynzo end-to-end completion plan

## Scope and current state

The [flow map](../docs/FLOW_SPRINT_IMPLEMENTATION_PLAN.md) and [E2E specification](../docs/E2E_FLOWS.md) define the product scope. Rechecked against `0b44063` on 2026-12-03. The React frontend and Fastify API cover the core board journey and expose collaboration, productivity, planning, and integration features. Mongoose runs the API. Prisma 6 maintains the MongoDB schema mirror.

E01–E11 and the local portion of E12 are complete. DB-01 through DB-04 and BE-01 through BE-08 are verified locally. The December 4 backend rehearsal passed 25 tests, OpenAPI and Prisma checks, and local proxy routing for REST and Socket.IO. The earlier browser verification remains recorded in the [to-do list](todo.md). E12 release sign-off remains open for [staging database checks](modules/database.md#deployment-checks-still-open) and [deployed ingress verification](modules/socket.md#so-04--keep-live-events-consistent-with-durable-delivery).

## Module guides

| Module | Sub-stack | Owns |
|---|---|---|
| [Frontend](modules/frontend.md) | React 19, Vite, TanStack Router, Tailwind, shadcn/Base UI | Screens, API clients, view refresh, permission-aware controls, and browser behavior |
| [Backend](modules/backend.md) | Node 24, Fastify, Zod, Mongoose, OpenAPI, Vitest | HTTP contracts, authorization, alerts and activity, dashboard calculations, integrations, and workers |
| [Database](modules/database.md) | MongoDB replica set, Mongoose, Prisma 6 | Persistent models, atomic writes, indexes, backward compatibility, and legacy-data rehearsal |
| [Socket.IO](modules/socket.md) | Socket.IO on Fastify, socket.io-client in React | Connection lifecycle, project rooms, event delivery, and realtime refresh |

Keep E06–E12 in the [end-to-end checklist](todo.md). Check off implementation subtasks in their module guide, then check off the parent flow when its frontend, API, persistence, and realtime checks pass.

## Delivery order

| Gate | Flow | Required evidence | Tasks |
|---|---|---|---|
| Browser baseline | Signup, invite, inbox, board, productivity, and extensions | Preserve the four passing browser journeys and the completed account and task lifecycle checks. | E01–E04 closed |
| Core release | Sign in and resume → invite → project and team → task → move → realtime → revoke | Preserve the verified reconnect, token expiry, failed-write, role-change, and revocation behavior. | E05 closed |
| Collaboration and productivity | Discuss work → receive notifications → find work → complete subtasks and checklist items | Verify scoped notifications and search, leaf-task progress, attachment access, signed-in navigation, and stable state on reload. | E06–E08 |
| Planning and extensions | Plan sprints → schedule work → use custom boards, roles, and external integrations | Reconcile persisted planning and reporting. Verify custom roles, the API key lifecycle, import retry behavior, signed webhooks, recurring occurrences, and audit scope. | E09–E11 |
| Final release | Run the whole suite on a clean test database, then rehearse with legacy fixtures | Capture passing build, lint, test, browser, and schema checks, plus evidence of a safe retry for legacy board repair. | E12 |

1. Database first is complete. DB-01 added the typed inbox, DB-02 added the transactional outbox, DB-03 made recurrence generation and cancellation atomic, and DB-04 rehearsed legacy repairs and session cleanup.
2. Backend implementation and local verification cover BE-01–BE-08 and the Socket.IO server. The API binds to one IP through `API_BIND_ADDRESS` so Engine.IO polling and REST share one listener. Browser recovery and project switching passed under SO-02.
3. FE-01 through FE-04 are implemented. The recorded browser checks cover contextual activity, dashboard counts, cross-board and planning refresh, and workspace audit export.
4. Confirm the target API replica count and bind address in SO-04. Verify the API and Socket.IO through the deployed ingress. For multiple API instances, add a shared adapter and polling affinity, then verify that a client on one instance receives a committed update from another.
5. Rehearse legacy board repair and inventory legacy session fields on the staging replica set. Record the staging database and ingress results before closing E12.

## Implementation decisions

- Keep the current Vite and TanStack Router frontend and the Fastify API. Reuse scoped project and workspace services for authorization and existing shadcn components for controls and feedback.
- Use a disposable MongoDB replica set for transaction and concurrency tests. Exercise legacy repairs against fixtures and confirm Mongoose and Prisma target the same database before any shared schema operation.
- Socket.IO rooms currently run in one API process. Verify this topology for the release. A shared adapter and multi-instance delivery tests are prerequisites if deployment uses multiple API instances.
- Local invitations use link delivery. Verify actual email and outbound HTTPS webhooks against controlled test receivers. Keep credentials out of the repository and out of browser reports.

## Verification

Use Node 24. Run `npm run verify` and `npm run db:check` from `backend/`. Set `VYNZO_TEST_MONGODB_URI` to the disposable replica set when running backend integration tests so they execute. Run `npm run lint`, `npm run build`, `node --test tests/board-order.test.ts`, and `npm run test:e2e` from `frontend/`. The [Playwright configuration](../frontend/playwright.config.ts) starts the frontend and API around a local replica set, with an optional `VYNZO_CHROME_PATH` for an installed browser. Run Prisma validation separately.

Update the evidence and checkboxes in [the to-do list](todo.md) as each gate clears. A passing focused test covers its own flow. Release sign-off also requires the remaining acceptance checks in that release.
