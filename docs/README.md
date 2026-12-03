# Vynzo Docs

Planning, design, and implementation docs grounded in `PRD/Vynzo_PRD.md` and `PRD/Vynzo_Technology_Stack.md`.

## Product & Flow

| Doc | Purpose |
|---|---|
| [E2E_FLOWS.md](./E2E_FLOWS.md) | End-to-end user flows, system behavior, edge states, realtime sequence |
| [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) | Phased execution plan, acceptance matrix, risks, definition of done |

## Design & UX

| Doc | Purpose |
|---|---|
| [DESIGN_DIRECTION.md](./DESIGN_DIRECTION.md) | Visual direction, tone, design mode, principles |
| [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Tokens, typography, spacing, component specs, motion, dark mode |
| [UI_UX_SPEC.md](./UI_UX_SPEC.md) | Screen-level look/feel, layout, component behavior, interaction states |
| [ACCESSIBILITY.md](./ACCESSIBILITY.md) | WCAG 2.2 AA checklist, keyboard/focus/ARIA/realtime accessibility |

## Engineering

| Doc | Purpose |
|---|---|
| [API_CONTRACT.md](./API_CONTRACT.md) | Draft REST v1 + Socket.IO event contract |
| [DATA_MODEL.md](./DATA_MODEL.md) | MongoDB entities, relationships, indexes, integrity rules |
| [DATABASE.md](./DATABASE.md) | Database setup, runtime collections, and end-to-end data flows |
| [FRONTEND_PLAN.md](./FRONTEND_PLAN.md) | Frontend architecture, routes, state, components, milestones |
| [BACKEND_PLAN.md](./BACKEND_PLAN.md) | Modular monolith modules, authZ, realtime, integrity, phases |
| [SECURITY_PERMISSIONS.md](./SECURITY_PERMISSIONS.md) | Auth/session, RBAC policy, security baseline, threat mitigations |
| [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) | Test pyramid, required scenarios, fixtures, quality gates |

## Scope Note

P0 core journey first: sign in -> workspace -> invite -> project -> initial team -> board -> task (team required) -> assign/move -> realtime. **Every project must have at least one Team, and every task must belong to a Team.** One-level subtasks are Release 2. Deployment infrastructure remains on hold until explicitly approved.
