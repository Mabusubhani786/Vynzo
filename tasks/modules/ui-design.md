# Vynzo UI design implementation plan

**Goal.** Give every PRD screen a clear primary action, predictable navigation and actionable states.

**Architecture.** Extend the current app shell and route hierarchy. Use view tabs for related project work and a task sheet over the board. Share page layout and state patterns through existing components.

**Tech stack.** React, TanStack Router, Tailwind v4, shadcn Base UI, Inter Variable and Lucide.

**Spec.** [PRD §§4, 6, 9 and 11](../../PRD/Vynzo_PRD.md) and [current coverage](../prd-coverage.md).

## UI-01 — Establish the shared visual rules

**Files.** `frontend/components.json`, `frontend/src/index.css`, `frontend/src/routes/__mainLayout.tsx` and `frontend/src/components/ui/`.

- [x] Pin the existing Navy/Gold theme. Use Navy for text/navigation and Gold as a deliberate primary accent with the existing foreground token. Use semantic background, card, border, muted, focus and feedback tokens in both themes. Never rely on color alone for role, priority, overdue or connection status.
- [x] Use current Inter scales. Page title at 20–24 px, section headings at 16–18 px, body at 13–14 px and metadata at 12 px. Use the existing radius tokens, a 4/8/12/16/24 px spacing rhythm, quiet borders and restrained elevation. Keep navigation and cards compact enough to show work without truncating critical content.
- [x] Reuse Sidebar, Breadcrumb, Tabs, Card, Table, Sheet, Dialog, AlertDialog, Field, Badge, Skeleton, Empty, Alert and toast. Use one filled primary action per page or form. Use titled overlays, accessible names, associated field errors and visible focus. Keep search/filters in place when background data refreshes.
- [ ] Design at 1440×900, 768×1024 and 390×844. Desktop keeps sidebar and broad work surfaces. Tablet uses a collapsible rail and wrapping toolbar. Mobile uses drawer navigation, stacked content and full-width sheets. Keep horizontal scrolling inside Board or Timeline. Respect reduced motion.
- [ ] Record approved visual targets for changed page families using synthetic names and data, then capture light/dark screenshots at these sizes during implementation. Compare real rendered states before closing a task. No new preset or library is required.

## UI-02 — Account, invitation and workspace entry

| Surface and current file | Design direction | Required states |
|---|---|---|
| Sign in and Register · `__authLayout/sign-in.tsx`, `sign-up.tsx` | Center a focused form under the Vynzo wordmark. Show authentic labels, password control, one submit action and a link between flows. Return to an authorized deep link after authentication. | Default, submitting, field error, invalid credentials, duplicate account, expired session |
| Invitation · `invitations/$token.tsx` | Center invitation context and one CTA. Show workspace identity after validation. Existing accounts accept after sign-in, new users activate through the existing secure flow. | Checking, sign-in required, wrong account, expired/revoked/used, accepted |
| Onboarding and workspace picker · `onboarding.tsx`, `workspaces/index.tsx` | Present create/join guidance for zero workspaces. Otherwise show scannable workspace rows with name and role. Keep the active workspace apparent in the shell. | Empty, create pending, validation, fetch retry, selection, revoked |
| Profile and system pages · `settings.tsx`, `access-denied.tsx`, `__root.tsx` | Separate Profile, Password and Appearance cards. Keep system errors in a calm content panel with a safe return action. | Pending/saved fields, invalid password, signed-out, missing, unavailable and offline |

- [ ] Design a reusable auth card and page-state treatment from current components. Provide desktop/mobile wireframes and tab order. Verify successful redirect, wrong account and unresolved workspace cases under FE-05 and QA-01.

## UI-03 — Dashboard, project overview and teams

| Surface | Design direction | Required states |
|---|---|---|
| Home and workspace dashboard · `home.tsx`, workspace `index.tsx` | Lead with due/assigned work, then status totals and recent updates. Keep counts labeled and scoped. Mobile stacks sections in action order. | No work, overdue, due today, partial/private data, error and retry |
| Projects list and create/edit · `projects/index.tsx`, `project-create-form.tsx` | Name-first project rows show status, visibility and target date. Compact dialog for project details and one required choice of existing team or new team. Archive uses confirmation. | Zero projects, filtered empty, access denied, invalid dates, missing initial team, archived |
| Project Overview · `projects/$projectId.tsx` | Add Overview beside Board. Show name/status/visibility and dates, column totals and leaf completion with denominator, then overdue/recent work and activity preview. Link each item to its board/task. | Zero totals, several boards with equal column names, unavailable linked items, partial/error and viewer |
| Teams · `teams.tsx` and current team settings dialog | Team list remains compact. Team detail separates Work and Members. Work uses project/team context, status/assignee grouping and a progress count. Managers see eligible management actions. Mobile rows surface title, status and due date first. | No teams, no matching work, unassigned individual, overdue, parent with unfinished subtasks, inaccessible project |

- [x] Sketch desktop hierarchy as header → totals → due/recent work + activity. Stack these sections on mobile. Sketch team detail as team name → Work/Members → filters → results. Verify read-only variants with FE-06 and FE-07.
- [ ] Extend the December 5 light-theme owner dashboard smoke check to dark theme, viewer access, longer status labels and multiple projects. Verify chart and text counts agree, keyboard access works where counts expand, and narrow layouts retain readable labels. Check Overview and Team Work read-only layouts in the same pass.

## UI-04 — Board and task detail

- [x] Use the current project header and Board tab. Keep board picker, title search, status/team/priority/assignee/due filters and a text connection badge together. Put the primary New task action above the board for users who can write. Show a clear-filter action when no cards match.
- [x] Design the board as labeled columns with visible counts, readable cards and clear drop indicators. Cards lead with title and place priority, team, assignee and due date below. Provide labels when BE-11 lands. Empty columns keep a visible add/drop affordance. On mobile, constrain scrolling to the board and keep movement available via the task sheet.
- [x] Reuse the task Sheet for create and detail. Title and action menu lead. Status, team, assignee, priority and dates follow. Keep description, subtasks and checklist together, then attachments, comments and history. Display parent/child context and completion count. Confirm hierarchy deletion and return focus to a meaningful control after closure.
- [x] Verify keyboard move focus after success and conflict in the core Chrome journey.
- [ ] Finish the board state matrix for loading, empty, filtered, Viewer, pending, offline/reconnect and archived/deleted states. Verify mobile overflow and touch move controls under FE-08 and QA-01.

## UI-05 — Inbox, activity, members and settings

- [ ] Inbox uses a readable row with type, title, timestamp and a distinct unread indicator. Keep Open and Mark read independently keyboard accessible. Use safe unavailable feedback for stale targets. Activity rows show actor, action, resource and time, with plain text for missing/private targets.
- [ ] Members separates active memberships and pending invitations. Show email, role and status; expose change role, resend, revoke and remove in row actions. Confirm access-changing actions. On mobile, stack row metadata without hiding actions.
- [x] Stack activity timestamps at phone widths, allow long activity labels and invitation addresses to wrap, and keep invite actions and inbox metadata available when they wrap.
- [x] Workspace Settings separates editable details and Audit export; reserve a destructive section for authorized actions that actually exist. Project settings groups details, member grants and custom roles. Distinguish pending, success, empty export and authorization failure. Check against FE-05 and FE-09.

## UI-06 — Productivity, Planning and Integrations

- [ ] Planning keeps scoped List, Calendar and saved views predictable, with Sprints, Timeline and Workload adjacent in current navigation. On narrow screens provide a readable agenda/task list and scrollable timeline. Preserve selected sprint, filters, and drafts on live updates.
- [ ] Sprints and backlog show explicit ordering actions, date ranges and conflicts. Timeline marks milestones and dependencies with text equivalents. Workload pairs charts with a readable table, denominator explanation and CSV action.
- [ ] Integrations groups API keys, webhooks, recurring tasks and import/export by purpose. Show one-time credentials only in their reveal/copy state. Use row status and confirm revoke/cancel. Explain primary-board import, 100-row limit and retry behavior next to the input.
- [ ] Record empty, pending, invalid input, conflict, read-only and failed-delivery states. Review examples from the current implementation before specifying visual targets. Verify with FE-10 and QA-04.

## UI-07 — Resolve remaining page and state coverage

- [ ] Cover every route listed in §4.3 and all error/empty states in §11. Include app index redirects, protected validation entry, missing/deleted resources and the existing About page in navigation checks. Avoid adding destinations with no product task.
- [ ] Walk one owner, one member and one viewer journey with keyboard, 200% zoom and reduced motion. Inspect 390 px overflow, visible focus and labels, form error announcements and live status. Log viewport, role, route, state and screenshots in the QA release evidence.

**Local implementation evidence.** Project Overview, Team Work, task labels, workspace images, membership confirmations and the missing-route state use the existing theme and components. Targeted Chrome checks covered the new Overview at 390 px and workspace image settings at 768 px. The tracked browser suite exercised desktop and mobile boards. Full light/dark captures and the complete screen/state matrix remain open.
