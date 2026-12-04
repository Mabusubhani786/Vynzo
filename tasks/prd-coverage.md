# Vynzo PRD coverage

Reviewed December 4, 2026 against the working tree, including the current audit download and task import changes. The [PRD](../PRD/Vynzo_PRD.md) defines expected behavior. The existing [E2E checklist](todo.md) records local runs. This inventory uses **Implemented** for code present, **Partial** for a specific missing or unresolved behavior, and **Verify** when code or prior checks exist but broader acceptance evidence is needed.

| PRD | Present implementation and remaining work | Owner |
|---|---|---|
| §3 Roles and access | Workspace and project checks exist. The workspace capability and create endpoint now allow active, explicit project managers to create projects in the same workspace. Owners retain role changes. Admins may remove regular members. | BE-09, FE-05 |
| §§4, 5.1 · Identity and navigation | Register, sign in, refresh, logout, profile settings, onboarding and private route guards exist. Verify direct links, expiry, responsive navigation and safe missing states across the route inventory. | FE-05, UI-01, QA-01 |
| §§5.2–5.3 · Workspace and invitations | Creation, switching, membership changes and expiring invitations exist. Workspace settings support name, description, and a private PNG/JPEG image up to 256 KB. Verify actual email delivery on staging. | FE-05, BE-12, BE-14, QA-03 |
| §5.4 and Flow 12 · Projects | List, create/edit, archive, members, dates and visibility exist. The shareable Overview tab shows scoped status counts, recent and overdue work, and activity. | BE-10, FE-06, UI-03 |
| §§5.5–5.6 · Teams and subtasks | Teams roster and management, project associations, required team ownership, one-level subtasks and progress exist. The Teams dialog has a Work view with filters, pagination and leaf completion. Team descriptions can be set from the create and edit forms. | BE-10, BE-14, FE-07, UI-03 |
| §§5.7–5.9 and Flow 11 · Board and tasks | Ordered boards, accessible move controls, board filters and version checks exist. Labels persist through the editor and API and appear on board cards. Verify accessible reorder across the remaining page-state matrix. | BE-11, DB-05, FE-08, UI-04 |
| §§5.10–5.13 and Flows 7–10 · Collaboration | Comments, readable activity, inbox, task assignment notices and invitation notices exist. Project creation and membership changes record activity transactionally. Task and comment notices use durable per-event retry. Verify the rest of the activity matrix and staging delivery. | BE-12, DB-06, FE-09, SO-05 |
| §5.14 · Dashboard | Dashboard status/overdue counts and scoped leaf-task totals exist. Verify date boundaries and keep workspace dashboard and project overview aligned. | BE-10, FE-06, UI-03 |
| §§7–8, 13.6–13.14 · Invariants and architecture | Mongoose transactions, Prisma mirror, optimistic versions, scoped rooms and an outbox are implemented. New summaries and labels reuse these boundaries. Verify rollback, concurrency and legacy reads. | DB-05–DB-07, SO-05, QA-02 |
| §§9–11 · UX and quality | Existing responsive shell and components provide baseline states. Verify the complete page/state matrix, bounded responses, tenant isolation, safe logs and accessibility. | UI-01–UI-07, BE-13, QA-01–QA-03 |
| §§12, 14–17 · Delivery and release | The PRD two-day schedule is historical. Keep §12 priorities and §15 acceptance cases as gates. E12 staging, documented demo setup and release evidence remain open. | QA-01–QA-04, E12 |
| §18 · Productivity, planning and extensions | Subtasks, checklists, files, mentions, reminders, calendar, saved views, sprints/backlog, timeline, workload, milestones, dependencies, custom boards/roles, keys, webhooks, recurrence and transfer are represented in code. Verify the roadmap against actual supported behavior. Advanced analytics and wider search need a separate product decision. | FE-10, UI-06, QA-04 |

## Design approach

Extend the existing app shell and add Overview and Team work within the current workspace/project hierarchy. A route-per-panel redesign would give more independent deep links, with navigation and loader churn across verified flows. The proposed default is targeted URL state for the views that need sharing. Retain the Fastify monolith, workspace/project authorization, MongoDB replica set, and existing Socket.IO pattern. The plan covers browser screens and text wireframes. Visual targets and captures are deliverables for the individual design tasks.

## Priority and dependencies

- P0 protects signed-in workspace access, permissions, task ownership, ordering, realtime and release safety. Resolve BE-09 before exposing any broader permission. QA-02 and the pending [E12 gates](todo.md) can proceed independently of visual refinements where a target exists.
- P1 closes the Overview, Team work, labels and activity requirements. Land read contracts before consumers. Run DB-05 with BE-11, then FE-08. Resolve notice event semantics in BE-12 before wiring DB-06 and FE-09.
- P2 preserves shipped roadmap features and inventories actual gaps. Workspace imagery, broader analytics, advanced search and any large Gantt redesign stay in the backlog until their intended scope is confirmed.

## Review focus

1. A removed or demoted member with a live board and old deep link loses access without seeing cached private content. SO-05 and QA-02.
2. A cross-team parent and subtask are counted once per eligible leaf without leaking private-project totals. BE-10, DB-07 and FE-07.
3. Legacy tasks without labels still open and remain editable. DB-05 and FE-08.
4. A committed task event retried during worker recovery yields one authorized notice. DB-06, BE-12 and FE-09.
5. A keyboard-only user can recover from a conflict or failed move and retain meaningful focus. UI-04, SO-05 and QA-01.
