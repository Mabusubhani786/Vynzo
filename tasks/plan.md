# Vynzo end-to-end completion plan

## Scope and current state

The [flow map](../docs/FLOW_SPRINT_IMPLEMENTATION_PLAN.md) and [E2E specification](../docs/E2E_FLOWS.md) define the product scope. This plan tracks the working tree on top of `d284b13`. The code now connects the React frontend, Fastify API, and MongoDB persistence for the core board journey. It also contains the collaboration, productivity, planning, and integration features from later sprints. Mongoose runs the API. Prisma 6 maintains the schema mirror.

The last live Chromium run against the isolated MongoDB replica set passed **one of three browser journeys**. The owner registered, invited a member, created a board, and saw a persisted task appear in the member’s session. The productivity journey stopped at a checklist toggle. The extensions journey stopped at a task-move button assertion. Those failures establish where to resume. First reproduce each with the current code and check persisted state before deciding whether to fix product behavior or update a timing-sensitive assertion.

## Delivery order

| Gate | Flow | Required evidence | Tasks |
|---|---|---|---|
| P0 browser baseline | Reproduce the failing productivity and extensions journeys | Checklist state and the task’s destination survive refresh. All three current browser journeys pass in a single run. | E01–E02 |
| Core release | Sign in and resume → invite → project and team → task → move → realtime → revoke | Verify existing-account invitations, session expiry, team and project authorization, and two-session reconnect and revocation. | E03–E05 |
| Collaboration and productivity | Discuss work → receive notifications → find work → complete subtasks and checklist items | Verify scoped notifications and search, leaf-task progress, attachment access, signed-in navigation, and stable state on reload. | E06–E08 |
| Planning and extensions | Plan sprints → schedule work → use custom boards, roles, and external integrations | Reconcile persisted planning and reporting. Verify custom roles, the API key lifecycle, import retry behavior, signed webhooks, recurring occurrences, and audit scope. | E09–E11 |
| Final release | Run the whole suite on a clean test database, then rehearse with legacy fixtures | Capture passing build, lint, test, browser, and schema checks, plus evidence of a safe retry for legacy board repair. | E12 |

## Implementation decisions

- Keep the current Vite and TanStack Router frontend and the Fastify API. Reuse scoped project and workspace services for authorization and existing shadcn components for controls and feedback.
- Use a disposable MongoDB replica set for transaction and concurrency tests. Exercise legacy repairs against fixtures and confirm Mongoose and Prisma target the same database before any shared schema operation.
- Socket.IO rooms currently run in one API process. Verify this topology for the release. A shared adapter and multi-instance delivery tests are prerequisites if deployment uses multiple API instances.
- Local invitations use link delivery. Verify actual email and outbound HTTPS webhooks against controlled test receivers. Keep credentials out of the repository and out of browser reports.

## Verification

Use Node 24. Run `npm run verify` and `npm run db:check` from `backend/`. Set `VYNZO_TEST_MONGODB_URI` to the disposable replica set when running backend integration tests so they execute. Run `npm run lint`, `npm run build`, `node --test tests/board-order.test.ts`, and `npm run test:e2e` from `frontend/`. The [Playwright configuration](../frontend/playwright.config.ts) starts the frontend and API around a local replica set, with an optional `VYNZO_CHROME_PATH` for an installed browser. Run Prisma validation separately.

Update the evidence and checkboxes in [the to-do list](todo.md) as each gate clears. A passing focused test covers its own flow. Release sign-off also requires the remaining acceptance checks in that release.
