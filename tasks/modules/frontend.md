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
- [x] Verify the saved-view scope in the product requirements before wiring a view into both Board and Planning. Preserve personal view ownership. Verified 2026-12-04: saved views query `project_id + member_id` (`productivity.controller.ts` list/create/update/delete), personal ownership preserved; views stay in the Project views panel only, not wired into Planning.

**Acceptance and verification.** One browser edits a task on another board and the open project calendar updates. A planning-only sprint reorder updates a second open Planning tab without reload. Replay an event and confirm the UI stays consistent.

## FE-04 · Put workspace audit export in workspace settings

**Flow.** E10 · An owner or admin exports workspace history before any active project exists.

**Depends on.** BE-04 audit authorization and response. **Scope.** Small.

- [x] Add the action to [workspace settings](../../frontend/src/routes/__mainLayout/workspaces/$workspaceId/settings.tsx) using the [existing audit API client](../../frontend/src/features/integrations/api.ts). Reuse the current download action and show an error if the server denies access. Done 2026-12-04: `Export workspace audit` button in `EditWorkspace`, `exportAudit` + `downloadJson`, error Alert on failure, status notice on success/empty.
- [x] Limit the Settings export to owners and admins. Show an explicit notice for an empty export. Follow the backend’s pagination links within the workspace audit endpoint and download a single JSON file after all pages load.
- [x] Explain the BE-05 import contract next to the file input. Import accepts up to 100 rows from the top-level tasks list, with an active team ID and a primary-board column ID for each row.

**Acceptance and verification.** Owner and admin can start export from an empty workspace. A regular member sees no export action and the API still denies direct access. Run the extensions browser flow and frontend lint and build.

The December 4 Chrome recheck downloaded an empty audit and 1,001 unique audit entries in order across two pages. It also verified that the file input exposes the primary-board guidance and that importing the same rows twice leaves one task after reload.

## PRD follow-up tasks

Use the [UI design plan](ui-design.md) for layouts and states and the [coverage map](../prd-coverage.md) for PRD links. Commands from `frontend/` are `npm run lint`, `npm run build`, `node --test tests/board-order.test.ts` and `npm run test:e2e`.

### FE-05 — Align account, workspace and permission states

- [ ] Audit `src/routes/__authLayout/`, `src/routes/invitations/$token.tsx`, the signed-in shell, workspace members/settings and account settings against UI-02/UI-05. Use the existing auth redirect and refresh paths. Keep form errors tied to fields and give missing, stale and denied requests a safe way back.
- [x] Apply approved BE-09 capabilities consistently in page actions and navigation. Verify invite/resend/revoke, workspace switch, direct links and last-owner/current-user safeguards. Add workspace image controls only after BE-14 and DB-08 define the contract.
- [x] Preserve immediate signup access. The [former verification route](../../frontend/src/routes/__authLayout/validate.tsx) redirects to sign-in or the signed-in dashboard, with both paths covered in Chrome.
- [x] Separate invitation validation failures from invalid links, offer keyboard retry and safe navigation, and tie rejected temporary passwords to their field. Invitation validation resets when the token changes.

### FE-06 — Build the project Overview

- [x] Add the Overview tab to `src/routes/__mainLayout/workspaces/$workspaceId/projects/$projectId.tsx`. Use `src/features/project/api.ts` to fetch BE-10 overview data on entry. Keep Board as the existing default and make Overview shareable via validated URL state.
- [x] Render scoped status, progress, overdue/recent tasks and activity as specified in UI-03. Open task links using their board and task IDs. Refresh the summary on the existing scoped project change signal. Exercise zero totals, viewer access, deleted links and due-today boundaries.

### FE-07 — Build Team work

- [x] Add Work and Members views to the existing Teams detail surface at `src/routes/__mainLayout/workspaces/$workspaceId/teams.tsx`. Consume the BE-10 Team work response through `src/features/project/api.ts`. Keep filters and pagination within the selected team.
- [x] Render status/assignee groups, unassigned individual and overdue filters, parent context, and leaf completion totals. Validate that switching teams clears stale data and a team member sees no private-project rows or counts.

### FE-08 — Complete task labels and board acceptance

- [x] Wire BE-11 labels through the existing project task API types and task detail forms under `src/features/project/`. Render text labels on cards without crowding long titles. Preserve all other fields during a labels-only update.
- [x] Restore keyboard focus after a successful cross-column move and after rollback on a conflict. Chrome covers both paths and confirms persistence on reload and live delivery.
- [x] Keep the selected board in the route and restore filters per member and board for the current browser tab. Clear filters with one action and ignore unavailable filter options.
- [ ] Finish the UI-04 loading, empty, viewer, offline and touch matrix, including label clearing and secondary-board restoration on a physical touch device.

### FE-09 — Complete collaboration states

- [ ] Verify `src/routes/__mainLayout/notifications.tsx` and `src/features/collaboration/project-activity.tsx` against UI-05. Where BE-12 adds supported event types, reuse the existing notice and activity components and handle generic fallbacks.
- [ ] Confirm independent mark-read state, safe unavailable links after access changes and readable activity for removed resources. Verify a new comment renders for a second authorized session.
- [x] Wire inbox history to the BE-16 cursor. Chrome covers retry, an empty page with older history, a last page and returning to the newest page. The invitation journey covers individual mark-read.
- [x] Preserve native link semantics for inbox pagination. The 320 px Chrome journey follows a history link with the keyboard after a failed first request.
- [x] Keep inbox mark-read operations independent and distinguish Task and Invitation rows. Revalidate the selected activity page during a live refresh, preserve its cursor and back navigation, and clear activity on access errors.

### FE-10 — Verify roadmap surfaces and close UI gaps

- [ ] Audit `src/features/productivity/` and `src/features/integrations/` with UI-06. Preserve current settings audit export and paginated history. For each landed roadmap feature, record loading, empty, permission-denied, and write success/failure evidence.
- [ ] Record confirmed gaps in QA-04 before expanding scope. Verify planning selections survive live refresh, personal views remain private, recurring controls reflect lifecycle state, and import retry retains a single persisted task.
- [x] Distinguish Task List and Calendar loading, empty and retry states. Present project-wide results after the planning response and discard stale data when project access is lost.

### FE-11 — Investigate intermittent route fetch failures

- [x] Fix the reproduced workspace failure when the response is interrupted during JSON parsing. Workspace and project loaders handle unavailable resources, and the workspace error offers retry. The tracked Chrome regression injects an interrupted response and recovers without a full page reload. Dev-server fetch errors still appeared during navigation in the passing suite.
- [x] Show a workspace-list fetch error and recover with the existing Refresh control. The browser test forces the initial failure and uses the keyboard to recover.

### FE-12 — Complete search and filter acceptance

- [x] Exercise combined Board search, status, team, priority, unassigned and due-state filters. Exercise combined Task List filters, no results, clearing filters and restoring filters from a saved view.
- [x] Support Unassigned in Task List and Calendar filters and preserve it in personal saved views.
- [ ] Cover assigned-member Task List filtering, archived and private work, and Viewer access. Confirm saved views remain personal and accessible in their project. Check that dashboard and project counts agree on scoped fixtures and refresh as specified. Track broader search under the deferred roadmap.
