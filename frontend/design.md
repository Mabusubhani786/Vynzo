# Vynzo Frontend Design — Theme, Colors and Global CSS

**Status:** Approved and implemented 2026-11-22; palette refined 2026-11-22
**Scope:** `frontend/` only. Stack constrained by `PRD/Vynzo_Technology_Stack.md`: React 19, Vite 8, TanStack Router, Tailwind CSS 4, shadcn + Base UI, Lucide, tw-animate-css, Inter Variable. No new dependencies.

## Intent

One visual language for the whole application. `src/index.css` is the **single source of truth** for colors, typography, spacing, radii, focus, motion and reusable component classes. Every screen uses those tokens/classes; no per-screen CSS files and no hardcoded color values in TSX.

## Approaches

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | One global `index.css` holding tokens + semantic component classes; all screens refactored to them | Single place to change the theme; needs editing all screens | **Chosen** |
| B | Keep utility classes in each screen and only document the palette | Doesn't meet "global CSS everywhere"; drift risk | Rejected |
| C | CSS modules per screen | More files, no single source of truth | Rejected |

## Theme

Product type: dense productivity tool. Tone: calm, quiet chrome; visual energy reserved for status, ownership and change. No purple gradients, no decorative glow, no continuous animation on the board. Accent family: one restrained blue, used only for primary actions, active navigation, links and focus.

### Palette — exact token values (oklch)

Canonical values live in `src/index.css` under `:root` and `.dark`. The tables below mirror them for review; edit the CSS, not this table, to change the product.

#### Light

| Role | Token | Value | Use |
|---|---|---|---|
| Canvas | `--background` | `oklch(0.985 0.002 250)` | page background |
| Primary text | `--foreground` | `oklch(0.21 0.012 250)` | headings, body |
| Surface | `--card` | `oklch(1 0 0)` | panels, cards, rows |
| Subtle surface | `--muted` | `oklch(0.965 0.004 250)` | column backgrounds, soft blocks |
| Secondary text | `--muted-foreground` | `oklch(0.48 0.012 250)` | captions, hints, labels |
| Structure | `--border` / `--input` | `oklch(0.90 0.006 250)` | dividers, input borders |
| Accent | `--primary` | `oklch(0.48 0.14 255)` | primary button, active nav, links |
| On accent | `--primary-foreground` | `oklch(0.99 0 0)` | text on `--primary` |
| Focus | `--ring` | `oklch(0.48 0.14 255)` | focus outline |
| Danger | `--destructive` | `oklch(0.55 0.19 25)` | delete/revoke actions |

#### Dark

| Role | Token | Value | Use |
|---|---|---|---|
| Canvas | `--background` | `oklch(0.18 0.012 250)` | page background |
| Primary text | `--foreground` | `oklch(0.96 0.005 250)` | headings, body |
| Surface | `--card` | `oklch(0.23 0.012 250)` | panels, cards, rows |
| Subtle surface | `--muted` | `oklch(0.27 0.012 250)` | column backgrounds |
| Secondary text | `--muted-foreground` | `oklch(0.72 0.012 250)` | captions, hints |
| Structure | `--border` / `--input` | `oklch(1 0 0 / 12%)` / `15%` | dividers, inputs |
| Accent | `--primary` | `oklch(0.72 0.12 255)` | primary button, active nav |
| On accent | `--primary-foreground` | `oklch(0.20 0.01 250)` | dark text on light accent |
| Focus | `--ring` | `oklch(0.72 0.12 255)` | focus outline |

#### Status colors (semantic only — never color alone)

| Status | Token (light / dark) | Soft badge classes |
|---|---|---|
| Success | `oklch(0.56 0.13 155)` / `oklch(0.72 0.13 155)` | `.vynzo-badge-success` |
| Warning | `oklch(0.72 0.14 75)` / `oklch(0.80 0.13 75)` | `.vynzo-badge-warning` |
| Danger | `oklch(0.55 0.19 25)` / `oklch(0.68 0.18 25)` | `.vynzo-badge-danger` |
| Info | `oklch(0.52 0.13 240)` / `oklch(0.72 0.12 240)` | `.vynzo-badge-info` |

Each status is paired with a text label (and an icon where space allows). Soft badges use the matching color at ~10% over the surface, with a 30% border.

#### Contrast intent
- Body text targets ≥ 4.5:1 against canvas/card in both themes; muted text stays above that threshold.
- `--primary` light is deliberately deep enough for white text; dark `--primary` is light enough for dark text.
- Borders and focus rings remain visible independently in both themes.
- Rendering was not measured in a browser here — treat contrast as a target to verify visually.

### Typography / spacing / radius / motion
- Inter Variable with a shared rem-based scale. Short labels are 12px, compact controls are 12.5px, and default body text is 13.5px at the default browser font size. Section headings are 15–17px, and page headings are 22–26px. Editable touch fields use 16px.
- 4px rhythm: 4/8/12/16/24/32/48.
- Radius 6–10px controls/cards; 12px sheets.
- Motion 120–180ms ease-out; `@media (prefers-reduced-motion: reduce)` disables non-essential transitions.
- Focus: 2px `--ring` offset on all interactive elements.

### Global component classes in `index.css` (exact names)

Layout/text: `.vynzo-page`, `.vynzo-page-title`, `.vynzo-subtitle`, `.vynzo-section-title`, `.vynzo-row`, `.vynzo-divider`, `.vynzo-hero`, `.vynzo-hero-panel`.
Surfaces: `.vynzo-panel`, `.vynzo-panel-pad`, `.vynzo-empty`.
Forms: `.vynzo-field`, `.vynzo-label`, `.vynzo-input`, `.vynzo-select`.
Actions: `.vynzo-btn`, `.vynzo-btn-secondary`, `.vynzo-btn-danger`, `.vynzo-link`.
Feedback: `.vynzo-error`, `.vynzo-error-summary`, `.vynzo-badge`, `.vynzo-badge-success`, `.vynzo-badge-warning`, `.vynzo-badge-danger`, `.vynzo-badge-info`.
Board: `.vynzo-board`, `.vynzo-column`, `.vynzo-column-title`, `.vynzo-task-card`.
Navigation: `.vynzo-nav-link`, `.vynzo-nav-link-active`.

These wrap Tailwind tokens via `@apply` and shadcn/Base UI primitives; components keep their accessibility behavior.

## Usage rules
1. Import only `src/index.css` from `main.tsx`; never add another global stylesheet.
2. Use semantic tokens/classes (`bg-primary`, `.vynzo-btn`) — never raw hex, rgb, hsl or oklch in TSX.
3. Status color is never the only signal; pair it with text or an icon.
4. Add a new shared pattern as a `.vynzo-*` class in `index.css`, not as per-screen CSS.
5. Dark mode is token remapping under `.dark`; do not hardcode dark variants on screens.

## Screens covered
auth layout, sign-in, sign-up, validate, invitation accept, root, main layout/sidebar, home, about, settings, workspaces list/create, workspace members, workspace projects, project board.

## Verification
- Frontend `typecheck`, `build`, `lint` pass (fast-refresh warnings only).
- Grep: no hex/rgb/hsl/oklch colors in TSX; one CSS import; every screen uses global classes.
- Chrome review with fixture data at 1440 px and 390 px, plus a 1280 px dark dashboard. The review checked navigation, project tab layout, form validation, and notification read feedback.

## Implementation status
`design.md`, `index.css` and all listed screens are implemented. Future changes go through this document first, then `index.css`, then screens.

## Dashboard and signed-in layout

The signed-in shell uses a single content canvas with shared responsive gutters and workspace breadcrumbs. Primary pages use the same heading component. The dashboard moves the tabbed task queue and recent activity ahead of its charts. The divided metric row remains visible above them. The status chart uses leaf task counts from the dashboard and includes a text equivalent. Project progress shows both completed and total tasks, with links to projects.

The dashboard stacks the chart panels when space is limited. It keeps the navy and champagne navigation and uses theme-aware chart colors. Empty, loading, and failed requests have dedicated states.

Sign-in, sign-up, and invitations share a two-column layout that becomes a single column on mobile. The shared header search opens a page and workspace picker. Directory and record lists use the same search input and empty-state pattern. Record creation uses a Dialog on desktop and a Drawer on mobile. Account settings group profile and appearance beside password controls. The color tokens in `src/index.css` continue to define the light and dark palettes.
