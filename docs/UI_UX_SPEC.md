# Vynzo UI/UX Spec

## Visual Feel

- **Calm productivity:** neutral surfaces, clear typography, strong spacing, minimal decoration.
- **Trustworthy:** predictable layouts, visible system status, clear permission/error feedback.
- **Fast:** optimistic where safe, skeletons for loads, no full-page reload on board updates.

## Layout System

- Spacing scale: 4px base (4/8/12/16/24/32/48).
- Radius: 6px inputs/buttons, 10px cards, 14px sheets/modals.
- Borders: subtle `border` token; avoid heavy shadows.
- Content width: dashboard 1200-1400px max; board full-width with horizontal scroll.

## Typography

- Font: Inter Variable.
- H1 28/32 semibold, H2 22/28 semibold, H3 18/24 semibold, body 14/20 regular, meta 12/16 medium.
- Task titles 14/20 medium; avoid long all-caps.

## Color & Status

| Element | Style |
|---|---|
| Primary action | `primary` solid button |
| Secondary | `secondary`/outline/ghost |
| Destructive | `destructive`, confirmation required |
| Focus | visible ring using `ring` token |
| Low/Medium/High/Critical | muted badge + text label; never color-only |
| Overdue | red text/badge + "Overdue" label |
| Sync status | green dot "Synced", amber "Reconnecting", red "Offline" with text |

## Screen Specs

### Auth
- Center card, logo/name, short value prop, form, alt link.
- Errors inline; submit disabled while pending.

### Workspace Dashboard
- Header: workspace switcher, search, notifications, avatar.
- Sections: Projects, My Tasks, Recent Activity.
- Empty: illustration/icon optional, one-sentence explanation, primary CTA.

### Board
- Column header: name, count, menu, add task.
- Task card: title, team chip, priority badge, assignee avatar, due date.
- DnD: lift shadow small, drop placeholder, keyboard move menu.
- Realtime: subtle highlight on changed card for 1.5s; respect reduced motion.

### Task Detail Sheet
- Desktop right sheet; mobile full screen.
- Fields: title, team (required), status/column, priority, assignee, due date, labels, description.
- Sections: fields, description, comments, activity.
- Save state visible; conflict banner with refresh action.

### Members/Settings
- Table: member, email, role, status, actions.
- Invite modal: email + role; pending invites list with revoke.

## Interaction States

| State | Pattern |
|---|---|
| Loading | Skeletons matching final layout |
| Empty | Message + CTA |
| Error | Inline/banner + retry |
| Success | Toast or inline confirmation |
| Permission denied | Disabled action with tooltip or safe 403 page |
| Conflict | Banner "This task changed elsewhere" + Refresh |

## Accessibility

- Keyboard: Tab order logical, Enter/Space activate, Escape closes overlays, arrows in menus.
- Screen reader: labels for icon buttons, `aria-live` for toasts/sync, status text.
- DnD fallback: task menu "Move to..." column picker.
- Contrast/focus: WCAG AA; no information by color alone.
- Touch: >=40px targets on mobile.

## Responsive

- Mobile: drawer nav, board horizontal swipe/scroll, full-screen task sheet.
- Tablet: collapsible sidebar, board scroll.
- Desktop: persistent sidebar, board + optional detail panel.
