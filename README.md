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

- `backend/.env`: set MongoDB/JWT/server values.
- `frontend/.env`: set `VITE_API_URL` to the backend API base URL.

### 2. Install dependencies

```bash
cd frontend && npm install
cd ../backend && npm install
```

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
| [FRONTEND_PLAN.md](./docs/FRONTEND_PLAN.md) | Frontend architecture, routes, state, components, milestones |
| [BACKEND_PLAN.md](./docs/BACKEND_PLAN.md) | Modular monolith modules, authZ, realtime, integrity, phases |
| [SECURITY_PERMISSIONS.md](./docs/SECURITY_PERMISSIONS.md) | Auth/session, RBAC policy, security baseline, threat mitigations |
| [TESTING_STRATEGY.md](./docs/TESTING_STRATEGY.md) | Test pyramid, required scenarios, fixtures, quality gates |

### Scope Note

P0 core journey first: sign in -> workspace -> invite -> project -> initial team -> board -> task (team required) -> assign/move -> realtime. **Every project must have at least one Team, and every task must belong to a Team.** One-level subtasks are Release 2. Deployment infrastructure remains on hold until explicitly approved.