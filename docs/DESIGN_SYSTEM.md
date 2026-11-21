# Vynzo Design System

Grounded in `PRD/Vynzo_PRD.md`, `PRD/Vynzo_Technology_Stack.md`, and existing Tailwind 4 + shadcn/Base UI foundation.

## Principles

- **Calm productivity:** neutral surfaces, clear hierarchy, minimal chrome.
- **Semantic tokens only:** no raw hex in components; use CSS variables/Tailwind theme tokens.
- **Accessible by default:** WCAG 2.2 AA, keyboard/focus/labels, color not sole meaning.
- **Dense but readable:** board is scannable; detail views comfortable.
- **Purposeful motion:** 120-180ms; respect `prefers-reduced-motion`.

## Token Layers

### 1. Primitives (theme source)

| Token | Value intent | Notes |
|---|---|---|
| Neutral 0-950 | near-white to near-black scale | Surfaces/text/borders |
| Brand/Primary | restrained blue/teal family (finalize in theme) | One accent, not dominant |
| Success | muted green | Completed/synced |
| Warning | amber | Reconnecting/due soon |
| Danger | red | Destructive/overdue/error |
| Info | slate/blue | Neutral status |
| Radius | 6/8/10/14px | Controls/cards/sheets |
| Shadow | xs/sm/md | Minimal elevation |
| Font | Inter Variable | Existing stack |

### 2. Semantic Tokens (CSS vars)

| Token | Use |
|---|---|
| `--background`, `--foreground` | App canvas, primary text |
| `--card`, `--card-foreground` | Cards, panels |
| `--muted`, `--muted-foreground` | Secondary surfaces/text |
| `--primary`, `--primary-foreground` | Primary actions, active nav |
| `--secondary`, `--secondary-foreground` | Secondary actions |
| `--accent` | Subtle highlight/hover |
| `--destructive` | Delete/revoke/remove |
| `--border`, `--input`, `--ring` | Structure, inputs, focus |
| `--sidebar-*` | App shell sidebar |
| Status tokens: `--success`, `--warning`, `--danger`, `--info` | Badges/status text; add as theme extension |

### 3. Component Tokens

| Component | Key tokens/states |
|---|---|
| Button | primary/secondary/ghost/destructive; hover/focus/disabled/loading |
| Input | border/input bg/focus ring/error; label/help/error text |
| Card | card bg/border/radius/shadow-sm |
| Badge | semantic bg/text/icon; never color-only |
| Dialog/Sheet | overlay, content bg, focus trap, close |
| Toast | success/error/info; `aria-live` |
| Skeleton | muted animated placeholder; no layout shift |

## Typography

| Style | Size/Line | Weight | Use |
|---|---:|---:|---|
| H1 | 28/32 | 600 | Page title |
| H2 | 22/28 | 600 | Section title |
| H3 | 18/24 | 600 | Card/panel title |
| Body | 14/20 | 400 | Default |
| Body medium | 14/20 | 500 | Task title/labels |
| Meta | 12/16 | 500 | Timestamps, counts, badges |
| Tabular nums | inherit | 500 | Counts/dates where aligned |

## Spacing & Layout

- Base 4px scale: 4,8,12,16,24,32,48.
- Layout gutters: 16px mobile, 24px desktop.
- Max content width: 1400px dashboard; board full-width.
- Column min width: 280-320px; horizontal overflow on small screens.

## Component Specs

| Component | Default | Hover | Focus | Disabled | Error/Other |
|---|---|---|---|---|---|
| Primary button | `primary` bg, white text | slightly darker | visible ring | muted, no action | loading spinner |
| Task card | card bg, border | subtle border/shadow | ring if interactive | muted | drag lift: sm shadow |
| Input | border/input bg | border emphasis | ring | muted bg/text | destructive border + message |
| Badge | semantic soft bg + text | n/a | n/a | n/a | include text/icon |
| Avatar | muted bg, initials | n/a | ring if button | n/a | image fallback initials |

## Motion

| Interaction | Duration | Easing | Notes |
|---|---:|---|---|
| Hover/focus | 120ms | ease-out | Color/shadow |
| Sheet/dialog | 150-180ms | ease-out | Subtle slide/fade |
| DnD lift/drop | 120-150ms | ease-out | No bounce on board |
| Realtime highlight | 1500ms fade | ease-out | Optional; disabled in reduced motion |

`prefers-reduced-motion`: disable non-essential transforms/animations; keep instant state changes.

## Iconography

- Lucide React (existing). Consistent 16/20px sizes.
- Icon-only buttons require `aria-label`.
- Decorative icons: `aria-hidden="true"`.

## Dark Mode

- Support via existing theme provider; tokens remap in `.dark`.
- Verify contrast independently for both themes.
- No pure-black/white harshness unless contrast requires.