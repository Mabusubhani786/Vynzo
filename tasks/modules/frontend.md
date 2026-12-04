# Frontend tasks

**Stack.** React 19, TypeScript, Vite, TanStack Router, Tailwind, and the existing shadcn/Base UI components. Socket client behavior is tracked in [Socket.IO](socket.md). Use route loaders for REST data and refresh the owning loader or feature query when its data changes.

## FE-01 · Display invitation notices and contextual activity

**Flow.** E06 · An invited user sees a workspace invitation in the inbox. A project member can tell who acted on which resource.

**Depends on.** BE-01 for notice variants and BE-02 for activity summaries. **Scope.** Medium.

- [x] Extend the inbox API types in [collaboration/api.ts](../../frontend/src/features/collaboration/api.ts). Render task and workspace-invitation notices in [notifications.tsx](../../frontend/src/routes/__mainLayout/notifications.tsx). Use only destinations defined by the API contract and resolve access again when opened.
- [x] Verify that an invited user sees one unread notice, can mark it read, retains the read state after reload, and sees the pending notice disappear after accepting. [Browser coverage](../../frontend/tests/e2e/core.spec.ts)
- [x] Verify keyboard access to mark-as-read, loading and error feedback, and the browser state for expired or revoked invitations. Temp two-context browser spec (2026-12-04): Enter on focused `Mark read` persists read state across reload, invitation page shows `Checking invitation…`, revoked link renders `This invitation link is invalid` (expired 410 covered in E03).
- [x] Show actor and resource text in [project-activity.tsx](../../frontend/src/features/collaboration/project-activity.tsx). Use the API’s generic fallback when a name or target is unavailable. Temp spec confirmed `Unavailable resource` fallback plus actor name after task deletion.

**Acceptance and verification.** Browser fixtures show an invitation without a task ID and a task notice in one inbox. Reading one item leaves the other unread. Activity retains readable context when its resource is gone. Run the focused browser spec and frontend build.

## FE-02 · Show dashboard status totals and keep them current

**Flow.** E07 · A member sees progress and overdue work for accessible projects.

**Depends on.** BE-03 dashboard response. **Scope.** Medium.

- [x] Update [home.tsx](../../frontend/src/routes/__mainLayout/home.tsx) and the dashboard API types to show status counts with text labels, including an empty state. Present the API’s overdue classification consistently with board and planning filters. Done 2026-12-04: `Board status` card renders per-column counts with `No work items yet.` empty state; `Overdue work items` card uses API `overdueCount`/`dueDateCutoff` (due before cutoff, completed columns excluded — same rule as board/planning `overdue` filter).
- [x] Refresh dashboard data on returning to the route or after an applicable mutation in the current client. Reuse an existing scoped realtime signal if the dashboard already receives one. Check background refresh and permissions before introducing any broader subscription. Route-loader refetch on return verified in temp browser spec; no applicable home-page mutations; dashboard receives no scoped realtime signal, so no broader subscription was added.

**Acceptance and verification.** Counts match the seeded accessible leaf tasks, excluded projects remain absent, and the due-today item appears in the expected list. Run a focused dashboard browser test and frontend type-check.

## FE-03 · Refresh productivity and planning across boards

**Flow.** E08–E09 · A member leaves Calendar or Planning open and sees changes from another session.

**Depends on.** SO-03 project change signal. **Scope.** Medium. Land list/calendar and planning changes separately if they need different tests.

- [x] Forward the project change signal through the [project route](../../frontend/src/routes/__mainLayout/workspaces/$workspaceId/projects/$projectId.tsx) to [productivity-panel.tsx](../../frontend/src/features/productivity/productivity-panel.tsx). Refresh project-wide task data even when the visible board’s tasks have the same versions. Done 2026-12-04: `revision` prop added to `ProductivityPanel`, included in the `getPlanning` effect deps.
- [x] Give [planning-panel.tsx](../../frontend/src/features/productivity/planning-panel.tsx) its own refresh for planning-only changes. Keep selected filters and draft inputs intact. Route conflicting writes through the existing revision check. Done 2026-12-04: `revision` prop added to `ProjectPlanningPanel` alongside `versionKey`; sprint selection and filter state are component state and survive refetch; `expected_revision` + 409 → refetch unchanged.
- [x] Verify the saved-view scope in the product requirements before wiring a view into both Board and Planning. Preserve personal view ownership. Verified 2026-12-04: saved views query `project_id + user_id` (`productivity.controller.ts` list/create/update/delete), personal ownership preserved; views stay in the Project views panel only, not wired into Planning.

**Acceptance and verification.** One browser edits a task on another board and the open project calendar updates. A planning-only sprint reorder updates a second open Planning tab without reload. Replay an event and confirm the UI stays consistent.

## FE-04 · Put workspace audit export in workspace settings

**Flow.** E10 · An owner or admin exports workspace history before any active project exists.

**Depends on.** BE-04 audit authorization and response. **Scope.** Small.

- [x] Add the action to [workspace settings](../../frontend/src/routes/__mainLayout/workspaces/$workspaceId/settings.tsx) using the [existing audit API client](../../frontend/src/features/integrations/api.ts). Reuse the current download action and show an error if the server denies access. Done 2026-12-04: `Export workspace audit` button in `EditWorkspace`, `exportAudit` + `downloadJson`, error Alert on failure, status notice on success/empty.
- [x] Use the workspace role for the affordance. Handle an empty workspace and an empty audit export. If BE-05 changes import scope, update the integrations UI labels and validation to match its contract. Done 2026-12-04: button only renders when the settings loader role is OWNER/ADMIN (regular member gets the read-only card); empty-array export shows an explicit notice; BE-05 import contract already matches UI labels and `readImportTasks` validation (non-empty `tasks`, ≤100 rows) — no change needed.

**Acceptance and verification.** Owner and admin can start export from an empty workspace. A regular member sees no export action and the API still denies direct access. Run the extensions browser flow and frontend lint and build.
