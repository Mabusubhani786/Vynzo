# Vynzo — Final Technology Stack

> **Document type:** Final Technology Stack Specification  
> **Project:** Vynzo — Collaborative Project Management Platform  
> **Status:** Finalized recommended baseline — architecture and phase decisions clarified  
> **Architecture:** TypeScript-first modular monolith  
> **Basis:** Vynzo PRD v1.1, the supplied repository technology-stack document, and official documentation for the five requested UI resources  
> **Decision:** Retain the existing framework and database choices; add only the capabilities required for the MVP and planned releases.

---

## 1. Final Architecture Decision

Vynzo should be built as a **TypeScript-first modular monolith**.

Keep the current React, Vite, Fastify, MongoDB and TypeScript foundation. Organize the backend into business modules with explicit boundaries. Do not introduce microservices, Kafka, Kubernetes, GraphQL or a second database for the current product scope.

### Architecture principles

- REST is the authoritative interface for persisted commands and queries.
- Socket.IO distributes confirmed changes to authorized connected users.
- MongoDB is the durable source of truth.
- Redis supports background jobs and shared real-time coordination when required.
- Background workers handle non-request work such as email and reminders.
- Authorization is enforced on the server at workspace, project, team and resource levels.
- Team ownership and individual assignment remain separate concepts.
- Parent tasks and subtasks follow explicit hierarchy and progress rules.
- Design for horizontal scaling without adding distributed-system complexity prematurely.

## 2. Existing Repository Stack — Retain

The following technologies are identified in the supplied stack document as already present in the repository configuration. The package manifests and lockfiles were not included with the two Markdown source files, so exact installed versions and whether every item is a direct dependency remain unverified. Confirm them against `frontend/package.json`, `backend/package.json` and their lockfiles before installing or upgrading anything.

### 2.1 Frontend

| Area | Existing technology | Decision |
|---|---|---|
| Runtime/build | Vite 8 | Keep |
| Language | TypeScript ~6 | Keep |
| UI framework | React 19, React DOM 19 | Keep |
| Routing | TanStack React Router | Keep |
| Styling | Tailwind CSS 4 | Keep |
| UI components | shadcn, Base UI | Keep |
| Icons | Lucide React | Keep |
| Styling utilities | clsx, tailwind-merge, class-variance-authority | Keep |
| Animation utility | tw-animate-css | Keep |
| Fonts | Inter Variable | Keep |
| Quality tools | ESLint 10, TypeScript ESLint, Prettier | Keep |
| Package manager | npm | Keep |

### 2.2 Backend

| Area | Existing technology | Decision |
|---|---|---|
| Runtime | Node.js (ESM) | Keep |
| Language | TypeScript 6 | Keep |
| API framework | Fastify 5 | Keep |
| Database | MongoDB | Keep |
| ODM | Mongoose 9 | Runtime persistence |
| Password hashing | bcryptjs | Keep initially; use secure parameters |
| Token utilities | Existing JWT helper | Review and standardize session handling |
| Configuration | dotenv | Keep |
| Development tools | tsx, nodemon, tsconfig-paths | Keep |

### 2.3 Repository structure

Retain the current `frontend/`, `backend/` and `PRD/` structure. Separate package lockfiles are acceptable for this repository layout.

---

## 3. Final Frontend Stack

| Capability | Final technology | Priority | Purpose |
|---|---|---|---|
| Framework | React 19 + TypeScript | Existing | Application UI |
| Build | Vite 8 | Existing | Development and production builds |
| Routing | TanStack Router | Existing | Type-safe route and navigation management |
| Styling/UI | Tailwind CSS 4 + shadcn + Base UI | Existing | Responsive, accessible interface |
| Server state | `@tanstack/react-query` | Essential | API caching, mutations, loading/error states and invalidation |
| Client/UI state | `zustand` | Recommended | Workspace selection, UI preferences and transient state |
| Drag and drop | `@dnd-kit/core`, `@dnd-kit/sortable` | Essential | Accessible Kanban task and column interactions |
| Forms | `react-hook-form` | Recommended | Form state and submission |
| Frontend/shared validation | `zod` | Essential | Form validation and shared request/response contracts |
| Rich-text editing | `@tiptap/react`, `@tiptap/starter-kit` | Later / when required | Formatted task descriptions and richer comments |
| Real-time client | `socket.io-client` | Essential | Live board, task, comment and collaboration updates |
| Date utilities | `date-fns` | Recommended | Due dates, relative dates, calendar formatting and date comparisons |
| Data tables | `@tanstack/react-table` | Optional | Advanced team/task lists, sorting, filtering and column visibility |
| Unit/component testing | Vitest, React Testing Library, `@testing-library/user-event` | Essential for quality | Component and interaction testing |
| API mocking in tests | MSW | Recommended | Consistent frontend API test scenarios |
| Browser E2E | Playwright | Essential before release | Full user journeys |

### Frontend state ownership

- TanStack Query owns remote/server state.
- Zustand owns small, transient client/UI state.
- Do not copy API entities into Zustand when TanStack Query already manages them.
- Socket.IO messages should trigger targeted cache updates or invalidation; they should not become a second permanent source of truth.
- Use optimistic updates only where rollback and conflict reconciliation are implemented.
- Provide loading, empty, error, offline/reconnecting and permission-denied states.

### Frontend notes

- dnd-kit is required for Kanban interactions and should include keyboard-accessible alternatives.
- TanStack Table is useful for team task views and advanced list views, but it is not required for the basic Kanban board.
- Tiptap is not required for the initial basic task description/comment experience. Add it when formatted content is implemented.
- `date-fns` is a utility, not a calendar UI. The PRD's future calendar view can initially use the existing React UI and date utilities; select a dedicated calendar component only when that release is scheduled.

### 3.1 UI Component, Design and Motion Ecosystem

The following resources are approved as **component sources and implementation accelerators** for the React frontend. They complement the existing Tailwind CSS 4 + shadcn + Base UI foundation; they do not replace it. Prefer copying/adapting individual components into the repository and maintaining one consistent Vynzo design system.

| Resource | Role in Vynzo | Recommended usage | Decision |
|---|---|---|---|
| [shadcn/ui](https://ui.shadcn.com/) + Base UI | Core application component foundation | Forms, dialogs, menus, popovers, tabs, tooltips, accessible primitives and shared design tokens | **Primary foundation — retain** |
| [21st.dev](https://21st.dev/) | Discoverable React/Tailwind/shadcn component registry and AI-agent workflow | Find and adapt polished components for dashboards, navigation, settings, cards, tables and selected product screens | **Approved component source** |
| [Aceternity UI](https://ui.aceternity.com/) | Animated React/Tailwind components and visual effects | Use selectively for onboarding, empty states, product highlights, subtle background effects and special interactions | **Approved, use sparingly in the app** |
| [Thinking Orbs](https://www.thinkingorbs.com/) | Lightweight animated AI status indicators for React, JS and SwiftUI | React package: `@yogesharc/thinking-orbs`. Use only for a real AI reasoning/agent state; ordinary loading and saving states should use accessible Vynzo status patterns | **Optional / feature-dependent** |
| [Kokonut UI](https://kokonutui.com/) | React components focused on AI interfaces, plus inputs, cards, navigation and feedback | Reuse relevant chat/agent components only if an AI assistant or AI workflow is added; selectively reuse general components when they fit Vynzo | **Optional / feature-dependent** |
| [Kibo UI](https://www.kibo-ui.com/) | Composable shadcn-compatible functional components | Consider for file dropzones, richer tables, data display and other functional UI gaps not already covered by the core components | **Approved companion library** |
| [Motion](https://motion.dev/) | React animation runtime used by several component sources | If a selected component requires it, use the `motion` package and `motion/react` imports; inspect each component before adding it and do not install a second animation runtime unnecessarily | **Use only where needed** |

#### Component selection rules

1. **One design system:** shadcn + Base UI + Vynzo design tokens remain the source of truth for colors, typography, spacing, radii, focus states and component behavior.
2. **Do not install everything globally:** 21st.dev, Aceternity, Kokonut UI and Kibo UI are primarily sources/registries of components. Add only the selected component source and its required dependencies to the codebase.
3. **Check compatibility per component:** verify React version, Tailwind CSS 4 compatibility, whether it expects Radix UI or Base UI primitives, client-only/browser APIs, accessibility, keyboard behavior, responsiveness, bundle impact and license before adoption. The supplied stack names Base UI; do not assume every shadcn registry component is Base UI-compatible.
4. **Avoid duplicate primitives:** do not introduce a second button, dialog, dropdown, form or tooltip system when the existing foundation already provides one. Adapt the component to Vynzo tokens and shared primitives.
5. **Productivity UI first:** prioritize clear, dense, accessible task boards, team views, filters, forms, tables, activity feeds and notifications. Use decorative effects only when they do not reduce task clarity.
6. **Motion with restraint:** keep animations short and purposeful, respect `prefers-reduced-motion`, avoid continuous animation on dense task screens and do not animate every state change.
7. **Performance:** lazy-load heavy visual/3D effects, avoid large shader/canvas effects on core workspace routes, and test on lower-powered mobile devices.
8. **AI components are not an AI feature requirement:** Thinking Orbs and Kokonut UI do not imply that an AI assistant is in the current PRD scope. Add them only if a separately approved AI feature needs them.
9. **Own the code:** review and maintain copied component source in the repository; do not make production rendering dependent on a third-party registry being available at runtime.
10. **Registry setup:** add a registry namespace to `components.json` only when the team actually uses that registry. Do not add all registries pre-emptively. Keep the component source and dependencies pinned/reviewed through the project lockfile.

#### Suggested Vynzo usage by screen

| Vynzo area | Preferred approach |
|---|---|
| Workspace and project shell | Existing shadcn/Base UI primitives; selectively adapt 21st.dev navigation patterns |
| Kanban board and task cards | Custom Vynzo components built on existing primitives + dnd-kit; avoid decorative animation that interferes with drag/drop |
| Team task views and workload tables | TanStack Table where needed; consider Kibo UI data components after compatibility review |
| Forms, dialogs and settings | Existing shadcn/Base UI + React Hook Form + Zod |
| Empty states and onboarding | Selective Aceternity/21st.dev components adapted to Vynzo tokens |
| Notifications and processing states | Existing toast/status patterns; Thinking Orbs only for a real AI/processing status use case |
| Future AI assistant (if approved) | Evaluate Kokonut UI and Thinking Orbs for the dedicated AI experience |

**Important:** these libraries are not backend stack additions and do not change the architecture, database, API or domain model.

---

## 4. Final Backend Stack

| Capability | Final technology | Priority | Purpose |
|---|---|---|---|
| Runtime/language | Node.js + TypeScript (ESM) | Existing | Backend execution and domain typing |
| API framework | Fastify 5 | Existing | HTTP API and request lifecycle |
| API style | REST | Essential | Persistent commands and queries |
| API contract and documentation | Fastify route schemas + `@fastify/swagger` + `@fastify/swagger-ui` | Essential | Generate and serve the OpenAPI specification from validated route schemas; provide interactive API documentation |
| OpenAPI specification artifact | Versioned `docs/openapi/openapi.json` generated from the application (YAML export optional) | Essential | Maintain a reviewable, versioned API contract for frontend, QA and external consumers; do not hand-maintain a conflicting second schema |
| Validation | `zod` + `fastify-type-provider-zod` | Essential | Validate body, params, query and shared contracts |
| Authentication | `@fastify/jwt` or reviewed existing JWT integration | Essential | Signed access tokens |
| Cookie handling | `@fastify/cookie` | Recommended | Secure HTTP-only refresh/session cookies where cookie-based sessions are selected |
| Password hashing | bcryptjs | Existing | Password hashing with secure cost parameters |
| Database | MongoDB + Mongoose 9 | Existing | Durable application data |
| Real-time server | `socket.io` | Essential | Authorized live event delivery |
| Redis client | `ioredis` | When async jobs or multi-instance coordination are introduced | Redis connection for queues and shared coordination; do not add Redis as a mandatory MVP dependency without a concrete use case |
| Socket.IO scaling | `@socket.io/redis-adapter` | Only when horizontally scaling real-time servers | Cross-instance room/event delivery; not needed for a single API/realtime instance |
| Background jobs | `bullmq` | Release 2 / when async jobs are introduced | Email delivery, notification fan-out, reminders and scheduled work |
| Logging | `pino` | Essential for production | Structured application and request logs |
| Security headers | `@fastify/helmet` | Essential for production | HTTP security headers |
| Rate limiting | `@fastify/rate-limit` | Essential for production | Protect authentication and sensitive endpoints |
| CORS | `@fastify/cors` | Essential where cross-origin access is used | Restrict allowed frontend origins |
| File upload parsing | `@fastify/multipart` | Later, with attachments | Controlled multipart upload handling |
| Unit/integration tests | Vitest + Fastify `inject()` | Essential | Domain, route, validation and authorization tests |

### OpenAPI / Swagger decision

Maintain an explicit, versioned **OpenAPI specification** as a first-class project artifact.

- Use Fastify route schemas with Zod and `fastify-type-provider-zod` as the application contract source.
- Register `@fastify/swagger` to generate the OpenAPI document from the actual route schemas and route metadata.
- Register `@fastify/swagger-ui` to provide interactive Swagger UI for developers and QA.
- Export the generated specification to `docs/openapi/openapi.json` as the canonical checked-in artifact (a YAML export may also be provided if a consumer requires it). The committed file is a reviewable snapshot; regenerate it from the application schemas rather than editing it independently.
- Document every public endpoint's method, path, tags, summary, request parameters, request body, success responses, error responses, authentication requirements and relevant permission behavior.
- Define reusable schemas for common error responses, pagination, identifiers and standard response envelopes where those patterns are used.
- Include authentication/security schemes and bearer/cookie details accurately; never publish secrets or real credentials in the spec.
- Add a CI check that regenerates the OpenAPI document and fails when the committed specification is stale or differs from the generated output. Validate the document against the OpenAPI version selected by the Fastify Swagger plugin.
- Keep the Swagger UI restricted to development/staging or protected access in production. Do not expose internal/admin endpoints or sensitive implementation details publicly by default.
- Treat breaking API contract changes as deliberate versioned changes and review the generated spec in pull requests.

**Source-of-truth rule:** Zod/Fastify route schemas define runtime validation and generate the OpenAPI contract. The exported OpenAPI file is the checked-in, consumable artifact—not a separately maintained competing definition.

### Validation decision

Use **Zod as the primary validation approach** across frontend and backend.

- Keep shared schemas in a shared package/module that both applications can import.
- Integrate Zod with Fastify through `fastify-type-provider-zod`.
- Avoid maintaining separate frontend and backend definitions for the same request/response contract.
- Keep MongoDB/Mongoose persistence models separate from public API schemas.

### Authentication and session decision

The PRD requires registration, sign-in, sign-out, session renewal, expiration and revocation behavior. The technology list alone does not implement this policy.

Implement and document:

- Short-lived access tokens.
- A persisted refresh-session record with expiry and revocation state.
- Refresh-token rotation and reuse detection.
- Secure, HTTP-only, SameSite cookies if refresh tokens are cookie-based.
- Logout/session revocation.
- Server-side authorization on every protected resource operation.

Do not rely on a long-lived access JWT alone for revocable sessions. Review the existing JWT helper before adding a second JWT implementation.

---

## 5. Database, Cache and File Storage

| Capability | Final technology | Priority | Usage |
|---|---|---|---|
| Primary database | MongoDB + Mongoose | Keep | Users, workspaces, memberships, invitations, projects, teams, boards, columns, tasks, subtasks, comments, notifications and activity |
| Cache/coordination | Redis | Conditional — when async jobs or multiple app instances are introduced | Queue infrastructure and shared real-time coordination; not a mandatory single-instance P0 dependency |
| Job queue | BullMQ | Release 2 / when scheduled async workloads are introduced | Email delivery, notification fan-out and reminders; pair with a durable MongoDB outbox |
| File storage | S3-compatible object storage | Later release | Attachments, project documents and avatars |
| Upload handling | `@fastify/multipart` | With attachment feature | Validate upload size/type and stream files safely |
| Index management | Versioned migration/index scripts | Essential practice | Controlled index and database changes |

### MongoDB data and consistency rules

- Model workspace, project and team memberships explicitly.
- Keep team ownership separate from individual task assignment.
- **Every project must have at least one active Team; every task must have a required `teamId`.**
- Keep the data/domain design ready for one-level subtasks, but implement the feature in Release 2 in line with the PRD P2 prioritization. When enabled, a subtask must remain in the same project as its parent and have a required Team.
- Calculate team progress from the defined assigned leaf work items; do not double-count parent tasks and their subtasks.
- Use indexes based on real query patterns: membership lookups, project access, team assignment, board/column ordering, task status, assignees, due dates and activity timelines.
- Use pagination for task lists, comments, notifications and activity feeds.
- Define soft deletion, archival and retention behavior.
- Store attachment metadata in MongoDB and file bytes in object storage.
- Use MongoDB transactions for multi-document operations that require atomicity. Transactions require a replica-set or supported sharded-cluster deployment.

---

## 6. Email and Notifications

The PRD includes invitations and user notifications. The stack must include a delivery mechanism, but the PRD does not mandate a specific email vendor.

| Capability | Final decision | Priority |
|---|---|---|
| Email delivery | Provider adapter with Resend or an SMTP provider | Required for email invitations |
| Email integration | Provider SDK or Nodemailer for SMTP, selected according to provider | When implementing email |
| In-app notifications | Fastify module + MongoDB | MVP |
| Async delivery | BullMQ + Redis | Recommended |
| Live notification updates | Socket.IO | MVP/relevant real-time release |

Keep email delivery behind an application-level interface so the provider can be changed without rewriting invitation or notification business logic.

The PRD permits an invitation link to be sent or exposed through a configured delivery mechanism. If email delivery is not part of the first two-day MVP, provide a safe development invitation-link flow and add provider delivery in the next implementation phase. Do not put invitation tokens or private workspace data into public URLs, logs or analytics.

---

## 7. Real-Time Collaboration Architecture

**Final choice: REST + Socket.IO + MongoDB, with Redis coordination when needed.**

### Mutation/event flow

1. The client submits a command through a REST endpoint.
2. Fastify authenticates the user.
3. The backend checks workspace, project, team and resource permissions.
4. The domain service validates business rules and concurrency/version constraints.
5. MongoDB persists the change.
6. The system records the corresponding activity.
7. After successful persistence, the server emits the confirmed event.
8. Socket.IO sends the event only to authorized workspace, project, team, board or user rooms.
9. Clients update or invalidate the relevant TanStack Query data.
10. Reconnecting clients refetch authoritative state and reconcile.

### Real-time rules

- Never broadcast a mutation as successful before it is persisted.
- Never trust client-supplied room names or membership claims.
- Authorize room joins and event delivery on the server.
- Handle duplicate, delayed and out-of-order events.
- Include event IDs and resource versions where useful.
- Use optimistic concurrency for simultaneous task/column changes.
- Use an outbox pattern if reliable publication across persistence and messaging boundaries becomes necessary.
- Add the Socket.IO Redis adapter when multiple real-time server instances need shared room/event coordination.

### Durable event and queue decision

- Persist the business mutation and its durable event/outbox record in the same MongoDB transaction when they must succeed together.
- A dispatcher/worker reads pending outbox records and performs secondary work such as email and notification delivery.
- BullMQ + Redis can be introduced for scheduling, retries and worker concurrency when the workload justifies it; do not treat a successful queue enqueue as a substitute for a durable outbox record.
- Make consumers idempotent and track retry exhaustion/dead-letter handling.
- MongoDB transactions require a replica-set or supported sharded deployment. Configure local development/test MongoDB accordingly if transactions are used.

---

## 8. Testing Stack

| Test level | Technology | Coverage |
|---|---|---|
| Frontend unit/component | Vitest + React Testing Library + user-event | Components, hooks, forms and interactions |
| Frontend API mocking | MSW | Loading, success, validation and failure states |
| Backend unit | Vitest | Domain services and business rules |
| API integration | Fastify `inject()` + Vitest | Routes, schemas, authentication and authorization |
| End-to-end | Playwright | Registration through project collaboration journeys |
| Test data | Factories and isolated fixtures | Users, workspaces, roles, teams, projects, boards, tasks and subtasks |

### Required test scenarios

- Registration, login, logout, refresh and expired sessions.
- Workspace creation, invitation acceptance, expiry and revocation.
- Workspace and project role boundaries.
- Team membership changes and project access.
- Project creation requires initial Team; task create/update requires Team.
- Parent/subtask hierarchy and completion calculations (Release 2).
- Team progress without duplicate counting.
- Task creation, editing, deletion, movement and ordering.
- Concurrent updates and stale-version conflicts.
- Real-time room authorization and reconnect behavior.
- Notification recipient authorization and duplicate prevention.
- Activity history attribution and visibility.
- Unauthorized direct API access and guessed resource identifiers.

---

## 9. DevOps, Security and Observability

> **DEPLOYMENT INFRASTRUCTURE: ON HOLD.** Do not provision, configure or deploy cloud/hosting infrastructure as part of the current implementation. Keep deployment-specific infrastructure code, IaC, hosting manifests and deployment workflows commented out or out of active use until deployment is explicitly approved. This is a scope hold, not a removal of the future deployment plan.

| Capability | Technology/approach | Priority / status |
|---|---|---|
| Cloud/hosting infrastructure | Cloud resources, hosting setup and environment provisioning | **ON HOLD — do not implement now** |
| Infrastructure as Code | Terraform/Pulumi or equivalent, if selected later | **ON HOLD — do not add now** |
| Deployment manifests/workflows | Production deployment configuration and release automation | **ON HOLD — keep commented out / inactive** |
| Local development services | Docker + Docker Compose, only if needed for local MongoDB/Redis or reproducible development | Optional local development only; not a deployment setup |
| CI checks | GitHub Actions for lint, typecheck, tests and OpenAPI drift validation | Optional quality automation; no deployment job |
| Error monitoring | Sentry | Later, before production |
| Structured logging | Pino | Application-level logging; configure production collection later |
| Health checks | Fastify health/readiness endpoints | Implement in application; wire to hosting later |
| Secrets | Environment variables for local development; deployment secret manager later | Production secret infrastructure on hold |
| Distributed tracing | OpenTelemetry | Later, when operational complexity justifies it |
| Database backup | MongoDB backup/restore plan | Define before production deployment; execution infrastructure on hold |
| Dependency/security checks | Automated dependency and vulnerability checks | Can run locally or in non-deploying CI |

### Deployment hold boundary

- Do not create or activate cloud environments, hosting resources, deployment pipelines, infrastructure-as-code projects, production domains, CDN/load-balancer configuration or production secrets yet.
- Keep the top-level `infrastructure/` directory commented out in the proposed repository layout until the deployment phase is approved. If a future deployment task is authorized, restore the directory and add only the chosen provider's required configuration.
- Do not block application development on deployment tooling. Continue local development, application-level health endpoints, secure configuration handling, tests and OpenAPI generation.
- Docker Compose may be used solely for local development dependencies if useful; it must not be interpreted as approval to build deployment infrastructure.
- CI, if introduced now, must run quality checks only (lint, typecheck, tests and OpenAPI specification validation). Do not add deploy/release jobs.

### Security baseline

- Validate all incoming request data.
- Apply rate limits to authentication and sensitive endpoints.
- Configure CORS for known frontend origins.
- Apply security headers.
- Enforce authorization in backend services, not only in routes or the UI.
- Protect uploads with authorization, size/type limits and safe storage policies.
- Never log passwords, tokens or sensitive payloads.
- Use least-privilege credentials for database, storage and deployment.
- Keep secrets out of source control.
- Define backup and restore procedures before production use.

---

## 10. Suggested Backend Business Modules

Organize the modular monolith around these business capabilities:

1. Identity and Access — accounts, authentication, sessions, roles and permissions.
2. Workspace — workspace lifecycle, settings and membership.
3. Invitation — invitation tokens, expiry, acceptance and revocation.
4. Project — project lifecycle, settings and project membership.
5. Team — workspace teams, project associations, team leads and members, required team ownership rules.
6. Board — board configuration, columns and ordering.
7. Task — task lifecycle, status, priority, required team assignment, optional individual assignment, due dates and ordering.
8. Subtask — parent-child relationships, required team assignment and completion rules.
9. Collaboration — comments, mentions and activity history.
10. Notification — in-app notifications, preferences and delivery.
11. Attachment — upload authorization, metadata and object storage; later release.
12. Reporting — project progress, team workload and dashboards.

Modules should communicate through defined service interfaces or domain events. Avoid direct access to another module's internal models and collections.

---

## 11. Suggested Repository Organization

This is the target organization, not a requirement to restructure everything immediately.

```text
Vynzo/
├── frontend/
│   └── src/
│       ├── app/
│       ├── routes/
│       ├── components/
│       ├── features/
│       ├── hooks/
│       ├── lib/
│       ├── stores/
│       ├── services/
│       └── types/
│
├── backend/
│   └── src/
│       ├── app/
│       ├── config/
│       ├── plugins/
│       ├── modules/
│       │   ├── identity/
│       │   ├── invitation/
│       │   ├── workspace/
│       │   ├── project/
│       │   ├── team/
│       │   ├── board/
│       │   ├── task/
│       │   ├── subtask/
│       │   ├── collaboration/
│       │   ├── notification/
│       │   ├── attachment/
│       │   └── reporting/
│       ├── shared/
│       ├── infrastructure/     # Application adapters only; not deployment/IaC configuration
│       │   ├── database/
│       │   ├── redis/
│       │   ├── queue/
│       │   ├── storage/
│       │   ├── email/
│       │   └── realtime/
│       ├── workers/
│       └── server.ts
│
├── packages/
│   └── shared-contracts/     # Optional shared Zod schemas and API types
├── PRD/
├── docs/
│   └── openapi/              # Generated, version-controlled OpenAPI specification
# ├── infrastructure/        # HOLD: deployment infrastructure is deferred; keep this commented out until approved
└── README.md
```

A shared package is recommended only if the repository's build and TypeScript configuration can support it cleanly. Do not introduce a monorepo migration solely to share a few schemas; a small shared workspace package or a carefully maintained shared contract directory is sufficient.

---

## 12. Implementation Priorities

The PRD defines a two-day P0 MVP and separates P1/P2 and later-release capabilities. The full future roadmap should not be treated as a two-day implementation requirement. The PRD is internally inconsistent about groups/subtasks: §5.5–5.6 specifies them in detail, while §12.2–12.3 and §18 place key parts outside P0. The product direction previously specified for Vynzo requires group-based task management, so this stack makes the following explicit planning decision: group entities, project-group association and group-level task assignment are part of the first group-management release; one-level subtasks and group-assigned subtasks are Release 2. They are not silently treated as part of the two-day P0 exit criteria.

### Explicit PRD scope reconciliation

| Capability | PRD position | Final stack / delivery decision |
|---|---|---|
| Workspace, projects, board, tasks, task movement, realtime and access control | P0 | Two-day MVP baseline |
| Team entities, team membership, project-team association and required team task assignment | Detailed in §5.5–5.6 and architecture | **P0/Core domain rule:** every project must have at least one Team, and every task must belong to a Team.
| One-level subtasks and group-assigned subtasks | Detailed in §5.6, but listed as P2 / Release 2 | Release 2; design domain boundaries now, implement when that release begins |
| Comments, activity, notifications and progress summary | P1 / Release 1 | Add after the P0 journey is stable; prioritize comments and activity before richer notification workflows |
| Attachments, reminders, calendar, advanced filters | P2 / Release 2 | Defer until the relevant release |

This is a delivery clarification for the technology plan, not a silent rewrite of the PRD. If the product owner wants group assignment or subtasks inside the two-day P0 MVP, update the PRD's P0 list and delivery estimate explicitly before implementation.

### Phase 1 — MVP foundation

- Retain existing framework and database choices.
- Establish module boundaries and TypeScript conventions.
- Define authentication, session renewal/revocation and centralized authorization.
- Establish Zod validation and API response conventions.
- Configure MongoDB indexes and index-management scripts.
- Add baseline Pino logging, error handling and health checks.
- Add Vitest and Fastify integration-test foundations.
- Build workspace, membership, project, board, column and core task flows.

### Phase 2 — Core collaboration

- Add Team and team-membership management as P0/core.
- Add project-team associations and required task Team assignment, with optional individual assignees.
- Keep team membership separate from project access; enforce both permission boundaries.
- Implement comments and activity history.
- Add TanStack Query and dnd-kit.
- Add Socket.IO authentication, authorized rooms and confirmed events.
- Test reconnects, duplicate events, permissions and concurrent ordering.

### Phase 3 — Team productivity release

- Add one-level subtasks, including group and optional individual assignment.
- Add group progress calculations using leaf work items without parent/subtask double counting.
- Add richer notifications and mentions.
- Add BullMQ and Redis for asynchronous delivery and reminders.
- Add email provider integration.
- Add attachments with object storage and controlled upload handling.
- Add calendar view and advanced filters/saved views when scheduled.

### Phase 4 — Project planning release

- Evaluate sprint/backlog functionality.
- Add timeline/Gantt capabilities.
- Add workload/capacity planning, milestones and dependencies.
- Extend reporting based on validated product requirements.

### Phase 5 — Extensibility and production scale

- Add custom workflows and configurable permissions.
- Add external integrations, import/export, public API and webhooks.
- Add workspace-level audit/governance capabilities.
- Add OpenTelemetry and more advanced operational tooling when justified.
- Reassess scaling and service boundaries using real workload evidence.

---

## 13. Technologies Not Required Now

| Technology/approach | Decision | Reason |
|---|---|---|
| Microservices | Do not add now | Modular monolith is sufficient for the current team and scope |
| Kubernetes | Defer | Container deployment is sufficient initially |
| Kafka | Defer | Redis + BullMQ cover initial background-job needs |
| Elasticsearch/OpenSearch | Defer | Start with MongoDB indexes and native query capabilities |
| GraphQL | Do not add now | REST + OpenAPI fits the defined API needs |
| PostgreSQL migration | Do not add now | No demonstrated requirement to replace MongoDB |
| Next.js migration | Not required | Vite + React supports this authenticated application |
| Multiple databases | Avoid initially | Adds operational and consistency complexity |
| Dedicated calendar framework | Defer | Select only when calendar-view implementation is scheduled |
| Dedicated analytics warehouse | Defer | MVP reporting can use application data and indexed queries |

These are sequencing decisions, not permanent prohibitions. Revisit them when measurable product or operational requirements justify the additional complexity.

---

## 14. Final Recommended Stack — Quick Reference

| Layer | Final baseline |
|---|---|
| Frontend framework | React 19 + TypeScript |
| Frontend build | Vite 8 |
| Routing | TanStack Router |
| Styling/UI | Tailwind CSS 4 + shadcn + Base UI; 21st.dev, Aceternity UI, Kibo UI and Kokonut UI as selective component sources; Thinking Orbs only for relevant status UI |
| Server state | TanStack Query |
| Client state | Zustand, where needed |
| Forms | React Hook Form |
| Validation/contracts | Zod |
| Drag and drop | dnd-kit |
| Rich text | Tiptap, when required |
| Dates | date-fns |
| Data tables | TanStack Table, when advanced list views are needed |
| Real-time client | Socket.IO Client |
| Backend runtime | Node.js + TypeScript |
| Backend framework | Fastify 5 |
| API | REST + versioned OpenAPI specification; Swagger UI for interactive documentation |
| Backend validation | Zod + Fastify Zod provider |
| Authentication | Existing JWT integration, standardized session lifecycle |
| Database | MongoDB + Mongoose 9 |
| Real-time server | Socket.IO |
| Cache/coordination | Redis when async jobs or multi-instance coordination are introduced |
| Background jobs | BullMQ for Release 2 / scheduled asynchronous workloads |
| Email | Provider adapter; select Resend or SMTP when invitation/notification delivery is implemented |
| File storage | S3-compatible object storage, later release |
| Logging | Pino |
| Frontend tests | Vitest + React Testing Library |
| Backend tests | Vitest + Fastify inject |
| API mocking | MSW |
| Browser E2E | Playwright |
| Local containers | Docker + Docker Compose for local development dependencies only; deployment use on hold |
| CI quality checks | GitHub Actions for lint, typecheck, tests and OpenAPI drift validation only; deployment workflows on hold |
| Error monitoring | Sentry |
| Tracing | OpenTelemetry when justified |

---

## 15. Verification Notes and Final Constraints

### UI resource verification

The five requested resources were checked against their official public documentation on 22 November 2026:

- [21st.dev documentation](https://docs.21st.dev/) describes React/TypeScript/Tailwind components delivered in shadcn registry format and supports Vite projects.
- [Aceternity UI installation](https://ui.aceternity.com/installation) specifies React 19 and Tailwind CSS 4 support; its components use Motion and can be installed selectively through the shadcn CLI/registry.
- [Thinking Orbs](https://www.thinkingorbs.com/) documents the React package as `@yogesharc/thinking-orbs`; it is a focused AI status indicator library, not a general-purpose loading system.
- [Kokonut UI installation](https://kokonutui.com/docs) documents a shadcn registry workflow and Tailwind CSS 4 components; its collection is primarily positioned for AI interfaces and adjacent UI.
- [Kibo UI introduction](https://www.kibo-ui.com/docs) describes composable components built on shadcn/ui, including tables, file dropzones and AI chat primitives. Its [setup guide](https://www.kibo-ui.com/docs/setup) requires shadcn CSS Variables mode.

These checks validate that the resources are relevant to the React/Tailwind direction. They do **not** establish that every component is compatible with the repository's exact Base UI configuration. Check the source and peer dependencies for each selected component before installation.

### Swagger / OpenAPI implementation boundary

The target stack explicitly requires a maintained OpenAPI specification. Implement the Fastify Swagger plugins, generate the spec from the same Zod-backed route schemas used for runtime validation, commit the generated artifact under `docs/openapi/`, and add a drift check. The exact OpenAPI version and plugin configuration should be confirmed against the installed Fastify plugin versions when package manifests are available.

### Repository verification boundary

The supplied sources for this review were `Vynzo_PRD.md` and `Vynzo_Technology_Stack(1).md`. No `package.json`, lockfile, deployment configuration or source-code repository was supplied in this review. Therefore this document finalizes the **recommended target stack and architecture**, but does not certify the exact installed dependency versions, current code quality, runtime compatibility or deployment readiness.

---

## 16. Final Decision

**The existing technology stack is approved as the foundation for Vynzo. No framework or database migration is recommended.**

The additions to prioritize are:

1. TanStack Query for server-state management.
2. dnd-kit for Kanban interactions.
3. Zod and a shared contract strategy for validation.
4. Socket.IO for authorized real-time collaboration.
5. A clearly defined refresh-session and revocation implementation.
6. Redis and BullMQ for asynchronous jobs and multi-instance coordination when required.
7. Vitest, React Testing Library and Playwright for reliable testing.
8. Email provider integration for invitations and notifications.
9. S3-compatible object storage when attachment functionality is implemented.
10. Pino, health checks, CI/CD, backups and security controls for production readiness.
11. Use 21st.dev, Aceternity UI, Kibo UI, Kokonut UI and Thinking Orbs selectively as described in Section 3.1; keep shadcn + Base UI as the primary component foundation.
12. Enforce Team as P0/core: every project must have at least one Team and every task must belong to a Team; implement one-level subtasks in Release 2.

### Important implementation distinction

This specification is the **final recommended target stack**, not a claim that every package is already installed. Existing repository technologies must be verified against the lockfiles; recommended packages should be added only in the phase where their associated functionality is implemented.

The architecture must preserve Vynzo's defining domain model:

**Workspace → Projects → Teams → Tasks → Subtasks**

Every project must have at least one Team and every task must belong to a Team. Team ownership, individual accountability, permission boundaries, progress calculations and real-time event authorization must be implemented as explicit business rules—not left to frontend behavior or library defaults.
