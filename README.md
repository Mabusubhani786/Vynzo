# Vynzo

Vynzo is a collaborative project-management app for small teams to plan projects, organize work, assign responsibilities, and track progress on shared Kanban boards.

## Overview

- **Workspaces** hold members, invitations, teams, and projects.
- **Projects** belong to one workspace and contain one primary board with ordered columns.
- **Teams** are the accountable working units in a project. **Every project must have at least one Team, and every task must belong to a Team.**
- **Tasks** move through workflow columns, can be assigned to an individual, support comments/activity, and sync in near real time for authorized users.
- **Subtasks** (Release 2) are planned as one-level child tasks with required team ownership.

## Core MVP Journey

Sign in -> workspace -> invite member -> create project + initial team -> open board -> create task (team required) -> assign/move task -> see realtime updates.

## Tech Stack

| Layer | Current stack |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, TanStack Router, Tailwind CSS 4, shadcn/Base UI, Lucide |
| Backend | Node.js, TypeScript (ESM), Fastify 5, Mongoose 7, MongoDB |
| Auth/Security (planned/active) | bcryptjs, JWT/session flow, Zod validation, centralized server-side authZ |
| Realtime (planned) | Socket.IO with persisted-state-first confirmed events |

See [`TECH_STACK.md`](./TECH_STACK.md) and [`PRD/Vynzo_Technology_Stack.md`](./PRD/Vynzo_Technology_Stack.md) for details.

## Repository Structure

```text
.
├── frontend/                 # React + Vite client
├── backend/                  # Fastify + Mongoose API
├── PRD/                      # Product requirements and technology stack
├── docs/                     # E2E flows, design, API, data model, plans
├── TECH_STACK.md             # Current repo stack snapshot
└── README.md
```

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- MongoDB connection (for backend)

### 1. Configure environment

Copy env templates and fill required values:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

- `backend/.env`: set MongoDB/JWT values. Keep `PORT=4000` and `FRONTEND_ORIGIN=http://localhost:5173` so the local frontend is allowed by CORS.
- `frontend/.env`: `VITE_API_URL=http://localhost:4000` (already set in the tracked template). The browser sends the refresh cookie to this exact origin — use `localhost`, not `127.0.0.1`, unless the backend uses the same host.

With both dev servers running (`http://localhost:5173` and `http://localhost:4000`), sign-in/sign-up, `/api/v1/auth/refresh`, and sign-out work without further configuration. The backend API contract is served at `http://localhost:4000/docs` in non-production.

### 2. Install dependencies

```bash
cd frontend && npm install
cd ../backend && npm install
```

Vynzo uses Mongoose with a MongoDB replica set. Prisma 6 mirrors the runtime collections. From `backend/`, run **`npm run prisma:setup`** to check collection coverage, validate the schema, generate the client, and initialize the runtime indexes for users, notifications, the webhook outbox and delivery receipts, and recurrences.

Set `MONGODB_URI` for the API and use the same target for Prisma if you set `DATABASE_URL` explicitly. Mongoose owns runtime indexes, including sparse, partial, and TTL options. Reserve `npm run db:push` for isolated schema experiments. See the [database setup and rollout notes](tasks/modules/database.md#setup-and-rollout).

### 3. Run development servers

Frontend:

```bash
cd frontend
npm run dev
```

Backend:

```bash
cd backend
npm run dev
```

## Documentation

Planning, design, and implementation docs grounded in `PRD/Vynzo_PRD.md` and `PRD/Vynzo_Technology_Stack.md`.

### Product & Flow

| Doc | Purpose |
|---|---|
| [E2E_FLOWS.md](./docs/E2E_FLOWS.md) | End-to-end user flows, system behavior, edge states, realtime sequence |
| [IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md) | Phased execution plan, acceptance matrix, risks, definition of done |

### Design & UX

| Doc | Purpose |
|---|---|
| [DESIGN_DIRECTION.md](./docs/DESIGN_DIRECTION.md) | Visual direction, tone, design mode, principles |
| [DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) | Tokens, typography, spacing, component specs, motion, dark mode |
| [UI_UX_SPEC.md](./docs/UI_UX_SPEC.md) | Screen-level look/feel, layout, component behavior, interaction states |
| [ACCESSIBILITY.md](./docs/ACCESSIBILITY.md) | WCAG 2.2 AA checklist, keyboard/focus/ARIA/realtime accessibility |

### Engineering

| Doc | Purpose |
|---|---|
| [API_CONTRACT.md](./docs/API_CONTRACT.md) | Draft REST v1 + Socket.IO event contract |
| [DATA_MODEL.md](./docs/DATA_MODEL.md) | MongoDB entities, relationships, indexes, integrity rules |
| [DATABASE.md](./docs/DATABASE.md) | Database setup, runtime collections, and end-to-end data flows |
| [FRONTEND_PLAN.md](./docs/FRONTEND_PLAN.md) | Frontend architecture, routes, state, components, milestones |
| [BACKEND_PLAN.md](./docs/BACKEND_PLAN.md) | Modular monolith modules, authZ, realtime, integrity, phases |
| [SECURITY_PERMISSIONS.md](./docs/SECURITY_PERMISSIONS.md) | Auth/session, RBAC policy, security baseline, threat mitigations |
| [TESTING_STRATEGY.md](./docs/TESTING_STRATEGY.md) | Test pyramid, required scenarios, fixtures, quality gates |

### Scope Note

P0 core journey first: sign in -> workspace -> invite -> project -> initial team -> board -> task (team required) -> assign/move -> realtime. **Every project must have at least one Team, and every task must belong to a Team.** One-level subtasks are Release 2. Deployment infrastructure remains on hold until explicitly approved.
### Role seed

Pre-set roles live in `backend/src/seeds/roles.json`. Seed them from `backend/` before registering accounts on a fresh database.

```bash
npm run db:seed:roles                 # seeds app "vynzo" from the checked-in JSON
npm run db:seed:roles -- --app team2  # seed a different app name
npm run db:seed:roles -- --file ./my-roles.json
```

The command upserts by `(app_name, code)` and can be rerun. It uses the configured Mongoose connection.

### Generic JSON seed

Seed any registered collection from a JSON file with one command (run from `backend/`):

```bash
npm run db:seed -- --file src/modules/identity/seeds/user.json
npm run db:seed -- --file src/modules/identity/seeds/user.json --app team2
```

For the minimal seeded users only:

```bash
npm run db:seed:users
```

Registered collections: `role`, `user`. The file envelope is:

```json
{
  "app_name": "vynzo",
  "collection": "user",
  "key_fields": ["app_name", "email"],
  "documents": [{ "email": "admin@vynzo.local", "name": "Seed Admin", "password": "<bcrypt hash>", "role_codes": ["OWNER"], "is_active": true }]
}
```

Documents are upserted on `key_fields` (`app_name` is injected from the envelope or `--app`) and the command is safe to re-run. Unknown keys and invalid values are rejected before any database write. Passwords must be **precomputed bcrypt hashes** — plaintext values fail validation. `user.json` contains the hash of a known development password; rotate it before using this seed anywhere shared or production-like.

### PRD demonstration

Use a disposable MongoDB replica set, seed roles, and set `INVITATION_DELIVERY=link` for a local demo. Register an owner, use the workspace created at signup or create a new one, and invite a second account. Keep fixture passwords in your local environment or browser session.

1. Create a project with an initial team. Add a team-owned task, give it a label and an overdue date, and move it using the board or task sheet.
2. Open Project Overview to see the task in the status totals and overdue list. Open Teams and choose the team to group or filter its work. Parent tasks provide context, while the denominator counts leaf tasks.
3. Open the board in the second browser session. Add a comment and move a task. Verify the update appears live and retry after a connection interruption.
4. Use Workspace Settings to change the workspace image and export audit history. Owners may change workspace roles. Admins may remove regular members. An explicit project manager on an active project can create another project in that workspace.
5. Remove or demote the invited user and verify the next protected action and the live session reflect their new access.

Run `npm run verify` in `backend/` and `npm run build`, `npm run lint` and `npm run test:e2e` in `frontend/`. Set `VYNZO_TEST_MONGODB_URI` to the disposable replica set. Release sign-off still requires the actual ingress, SMTP/webhook destination and staging MongoDB checks described in the [release checklist](tasks/todo.md).
