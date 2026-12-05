# Vynzo Design Direction

## Intent

Vynzo is a shared workspace for small teams to plan, assign, and track work. The UI should feel **calm, clear, and dependable** - a tool people can scan all day without fatigue. Visual energy goes to status, ownership, and change; chrome stays quiet.

## Design Mode

| Surface | Mode | Direction |
|---|---|---|
| App shell, dashboard, board, task detail, settings | **Operate** | Dense, scannable, consistent, low-drama. |
| Sign-in/sign-up/onboarding | **Persuade/Onboard** | Clear value, low friction, confident but simple. |
| Empty states/help | **Read/Guide** | Explain what's missing and next action. |

## Look & Feel

- **Tone:** professional, modern, lightweight, trustworthy. Not playful, not enterprise-heavy.
- **Layout:** generous whitespace around dense data; strong alignment; visible hierarchy.
- **Shape:** small-to-medium radius (8-12px cards/panels, 6-8px controls), subtle borders, minimal shadows.
- **Color:** neutral base + one restrained accent for primary actions/focus; semantic colors for status only. No purple-gradient/AI-glow default.
- **Typography:** Inter Variable (already in stack). Clear size scale, tight headings, readable body, tabular numbers where counts/dates align.
- **Motion:** 120-180ms purposeful transitions (hover, panel open, drop indicator). Respect `prefers-reduced-motion`. No decorative loops on board.
- **Density:** board is information-dense; task cards compact but readable; detail panel comfortable for editing.

## Token Direction (Tailwind/shadcn CSS variables)

Use semantic tokens; avoid raw hex in components.

| Token role | Intent | Usage |
|---|---|---|
| `--background` / `--foreground` | App canvas/text | Page background, primary text |
| `--card` / `--muted` | Surfaces | Cards, panels, column backgrounds |
| `--primary` | Action/accent | Primary buttons, active nav, focus ring |
| `--secondary` | Low-emphasis action | Secondary buttons, chips |
| `--destructive` | Dangerous action | Delete/remove/revoke confirmations |
| `--border` / `--ring` | Structure/focus | Dividers, inputs, focus |
| Status tokens | Semantic only | Success, warning, danger, info badges |

**Status color rule:** color never carries meaning alone - pair with label/icon.

## Core Screens

### 1. Auth / Onboarding
- Split/simple centered layout: brand, value line, form, alternate action.
- Fields: email, password, name as needed. Inline validation.
- Post-auth onboarding: create workspace name; optional description; clear CTA.

### 2. Workspace Dashboard
- Top: workspace switcher, search/command, notifications, profile.
- Body: project cards/list, recent activity, my tasks summary.
- Empty: "Create your first project" primary CTA.

### 3. Project Board
- Header: project name, members, filter/search, view options, board status (synced/reconnecting).
- Columns: To Do/In Progress/Review/Done default; count badge; add task.
- Task card: title, team chip, priority, assignee avatar, due date, labels, subtask progress (later).
- Detail panel: right-side sheet/dialog; preserves board context.

### 4. Task Detail
- Title, description, status/column, team (required), priority, assignee, due date, labels.
- Comments/activity tabs or stacked sections.
- Destructive actions behind confirmation.

### 5. Settings/Members
- Simple table/list with role badges, invite action, pending invitations.
- Clear permission-aware disabling/hiding.

## Component Patterns

- **Buttons:** primary for one main action per area; secondary/ghost for others; destructive red only for confirmed destructive.
- **Forms:** React forms, server-side Zod contracts and field-level errors; disabled submit while pending; preserve input on failure.
- **Tables/lists:** TanStack Table for advanced group/task views; simple lists for MVP.
- **Dialogs/sheets:** confirm destructive actions; task detail in sheet on desktop, full screen on mobile.
- **Feedback:** toast for success/failure; inline status for sync/conflict; skeletons for loading.
- **Avatars/badges:** initials fallback; role/priority/status badges with text.

## Accessibility (WCAG 2.2 AA target)

- All interactive controls keyboard reachable; visible focus ring.
- Minimum 24x24px targets; comfortable 40px touch targets on mobile.
- Contrast: normal text 4.5:1, large/UI 3:1.
- Drag-and-drop has keyboard alternative (move task menu/buttons).
- Forms: labels, `aria-describedby` errors, no color-only validation.
- Modals/sheets trap focus, restore focus on close, Escape closes.
- Live updates announced politely (`aria-live`) for sync/conflict/toast where appropriate.
- Reflow at 400%/small screens without horizontal loss.

## Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| Mobile <768px | Stacked nav, collapsible sidebar/drawer, board horizontal scroll or column picker, task detail full-screen sheet |
| Tablet 768-1024px | Compact sidebar, board scroll, two-column detail where space allows |
| Desktop >1024px | Sidebar + content + optional detail panel; board columns visible with horizontal overflow |

## Content & Microcopy

- Short, direct labels: "Create project", "Invite member", "Move to Review".
- Errors explain cause and next step: "Invitation expired. Ask a workspace admin to send a new invite."
- Empty states guide action, not blame.
- No internal jargon in UI; use PRD terms consistently (Workspace, Project, Board, Task, Team).

## Design Risks to Avoid

- Over-styled board that hurts scan speed.
- Hidden permissions causing confusing failures; disable/hide + explain.
- Realtime updates moving items without user awareness; subtle highlight/reconcile.
- Decorative animation in dense task views.
- Inaccessible drag-only interactions.
