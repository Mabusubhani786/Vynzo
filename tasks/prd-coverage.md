# Vynzo PRD coverage

Rechecked December 5, 2026 against `9bd453d`. The [main PRD](../PRD/Vynzo_PRD.md) and [workspace/project PRD](../PRD/workspace_project_team_task_prd.md) define expected behavior. The [E2E checklist](todo.md) records local runs and links to pending module work.

The December 9 follow-up closes implementation gaps in invitation rate limiting and activity, assignment and move notices, workspace-list recovery, and keyboard navigation through inbox history. It also restores the MongoDB schema tooling and extends the browser coverage for recurring tasks. Staging evidence, the full accessibility and role matrix, and the deferred product decisions remain open in the [acceptance index](acceptance-index.md).

| PRD | Present implementation and remaining work | Owner |
|---|---|---|
| §3 Roles and access | Workspace and project checks exist. The workspace capability and create endpoint allow active, explicit project managers to create projects in the same workspace. Owners retain role changes. Admins may remove regular members. The approved release policy retains shipped owner rights, role names, team eligibility and optional individual assignment. | BE-09, BE-15, FE-05 |
| §§4, 5.1 · Identity and navigation | Register, sign in, refresh, logout, profile settings, onboarding and private route guards exist. Immediate signup access is approved for this release, and the legacy verification URL redirects. Verify expiry and direct links across the remaining browser and role matrix. | BE-15, FE-05, UI-01, QA-01 |
| §§5.2–5.3 · Workspace and invitations | Creation, switching, membership changes and expiring invitations exist. Workspace settings support name, description, and a private PNG/JPEG image up to 256 KB. Verify actual email delivery on staging. | FE-05, BE-12, BE-14, QA-03 |
| §5.4 and Flow 12 · Projects | List, create/edit, archive, members, dates and visibility exist. The shareable Overview tab shows scoped status counts, recent and overdue work, and activity. | BE-10, FE-06, UI-03 |
| §§5.5–5.6 · Teams and subtasks | Teams roster and management, project associations, required team ownership, one-level subtasks and progress exist. The Teams dialog has a Work view with filters, pagination and leaf completion. Team descriptions can be set from the create and edit forms. | BE-10, BE-14, FE-07, UI-03 |
| §§5.7–5.9 and Flow 11 · Board and tasks | Ordered boards, accessible move controls, board filters and version checks exist. Labels persist through the editor and API and appear on board cards. Verify accessible reorder across the remaining page-state matrix. | BE-11, DB-05, FE-08, UI-04 |
| §§5.10–5.13 and Flows 7–10 · Collaboration | Comments, readable activity, inbox, task assignment notices and invitation notices exist. Project creation and membership changes record activity transactionally. Task and comment notices use durable per-event retry. Verify the rest of the activity matrix and staging delivery. | BE-12, DB-06, FE-09, SO-05 |
| §5.14 · Dashboard | Dashboard status/overdue counts and scoped leaf-task totals exist. Verify date boundaries and keep workspace dashboard and project overview aligned. | BE-10, FE-06, UI-03 |
| §§7–8, 13.6–13.14 · Invariants and architecture | Mongoose transactions, Prisma mirror, optimistic versions, scoped rooms and an outbox are implemented. New summaries and labels reuse these boundaries. Verify rollback, concurrency and legacy reads. | DB-05–DB-07, SO-05, QA-02 |
| §§9–11 · UX and quality | Existing responsive shell and components provide baseline states. Verify the complete page/state matrix, bounded responses, tenant isolation, safe logs and accessibility. | UI-01–UI-07, BE-13, QA-01–QA-03 |
| §§12, 14–17 · Delivery and release | The PRD two-day schedule is historical. Keep §12 priorities and §15 acceptance cases as gates. Demo setup is documented. The synthetic member migration rehearsal and sprint status reconciliation are complete. E12 stays open pending a staging target and release evidence. | DB-09, QA-01–QA-03, QA-05, QA-06, E12 |
| §18 · Productivity, planning and extensions | Subtasks, checklists, files, mentions, reminders, calendar, saved views, sprints/backlog, timeline, workload, milestones, dependencies, custom boards/roles, keys, webhooks, recurrence and transfer are represented in code. Verify the roadmap against actual supported behavior. Advanced analytics and wider search need a separate product decision. | FE-10, UI-06, QA-04 |

## Design approach

Extend the existing app shell and add Overview and Team work within the current workspace/project hierarchy. A route-per-panel redesign would give more independent deep links, with navigation and loader churn across verified flows. The proposed default is targeted URL state for the views that need sharing. Retain the Fastify monolith, workspace/project authorization, MongoDB replica set, and existing Socket.IO pattern. The plan covers browser screens and text wireframes. Visual targets and captures are deliverables for the individual design tasks.

## Priority and dependencies

- P0 protects signed-in workspace access, permissions, task ownership, ordering, realtime and release safety. BE-09 records the current capability policy. BE-15 records the cross-PRD decision and tracks future password recovery scope. Local QA-02 and staging preparation can proceed in parallel.
- P1 completes the remaining UI state and event verification for existing Overview, Team Work, labels, activity and notices. Pair FE-08 with UI-04 and FE-09 with BE-12 and UI-05.
- P2 completes acceptance for implemented productivity, planning and integrations. Workspace imagery is already implemented. Broader analytics, advanced search and a fuller Gantt remain scope decisions.

## Review focus

1. A removed or demoted member with a live board and old deep link loses access without seeing cached private content. SO-05 and QA-02.
2. A cross-team parent and subtask are counted once per eligible leaf without leaking private-project totals. BE-10, DB-07 and FE-07.
3. Legacy tasks without labels still open and remain editable. DB-05 and FE-08.
4. A committed task event retried during worker recovery yields one authorized notice. DB-06, BE-12 and FE-09.
5. A keyboard-only user can recover from a conflict or failed move and retain meaningful focus. UI-04, SO-05 and QA-01.
