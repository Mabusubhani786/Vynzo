# Vynzo Accessibility Spec

Target: **WCAG 2.2 AA** for web app (desktop/mobile browsers).

## Principles

- Perceivable: text/controls readable, status not color-only.
- Operable: full keyboard, visible focus, no drag-only critical action.
- Understandable: clear labels, errors, predictable behavior.
- Robust: semantic HTML/ARIA, screen-reader friendly updates.

## Global Requirements

| Area | Requirement |
|---|---|
| Keyboard | All interactive elements reachable/operable via Tab/Shift+Tab/Enter/Space/Arrows/Escape |
| Focus | Visible focus ring (`ring`) on all controls; never remove outline without replacement |
| Contrast | Text 4.5:1 normal, 3:1 large/UI components/graphics |
| Target size | Minimum 24x24px; prefer 40px touch targets on mobile |
| Reflow | Usable at 320px width / 400% zoom without horizontal loss of content |
| Motion | Respect `prefers-reduced-motion`; no essential info in animation only |
| Semantics | Use native elements first; ARIA only when needed |

## Component Checklist

### Forms/Auth
- Every input has visible `<label>` or equivalent.
- Errors use text + `aria-describedby`/`aria-invalid`; inline near field.
- Submit disabled while pending; announce success/failure.
- Auth errors generic (no account enumeration).

### Navigation/App Shell
- Landmarks: `header`, `nav`, `main`, `aside` as appropriate.
- Skip link to main content.
- Current page indicated visually and with `aria-current="page"`.

### Board/Drag-and-Drop
- DnD not sole interaction: provide "Move to column..." menu/button per task.
- The board provides arrow-key movement on task cards and explicit move controls in task details.
- Drop target/position announced where possible; focus managed after move.
- Column/task counts exposed as text.

### Task Detail Sheet/Dialog
- `role="dialog"`/sheet pattern, `aria-modal="true"`, labelled.
- Focus trapped while open; Escape closes; focus restored to trigger.
- Destructive actions require confirmation dialog.

### Realtime/Status
- Sync status has text: "Synced", "Reconnecting", "Offline".
- Toasts/important updates use polite `aria-live` region; avoid noisy announcements.
- Conflict banner actionable: "Task updated elsewhere. Refresh."

### Tables/Members
- Use semantic table with headers for member/invitation lists.
- Row actions labelled (e.g., "Remove Alex from workspace").

### Color/Status
- Priority/status badges include text label/icon; never color-only.
- Overdue has "Overdue" text, not red only.

## Screen-Specific Notes

| Screen | Key checks |
|---|---|
| Sign in/up | Labelled fields, error summary/focus, password visibility toggle labelled |
| Dashboard | Empty states with CTA; cards keyboard accessible |
| Board | Horizontal scroll accessible; keyboard move fallback; column headers semantic |
| Task detail | Field labels, comment form label, save/conflict feedback |
| Members | Invite dialog labelled; revoke/remove confirmations |

## Testing

- Automated: eslint-plugin-jsx-a11y/axe in CI where added.
- Manual: keyboard-only pass, screen reader smoke (VoiceOver/NVDA), 200%/400% zoom, reduced motion, mobile touch.
- Include accessibility checks in PR review per `verification-loop`/quality gates.
