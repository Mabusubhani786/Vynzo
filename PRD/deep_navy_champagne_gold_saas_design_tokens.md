# Deep Navy + Champagne Gold

## SaaS Design Token System

**Product:** Workspace, Project, Team & Task Management SaaS\
**Design direction:** Premium, modern, enterprise-grade\
**Themes:** Light and Dark\
**Version:** 1.0\
**Status:** Finalized design foundation

------------------------------------------------------------------------

## 1. Design principles

-   Use Deep Navy as the primary brand foundation.
-   Use Champagne Gold as a restrained accent for emphasis and premium
    details.
-   Keep most content surfaces neutral to preserve readability.
-   Use semantic colors consistently for system feedback.
-   Use dedicated colors for roles, task statuses, and task priorities.
-   Support light and dark themes with the same brand identity.
-   Use mobile-first responsive layouts.
-   Maintain accessible contrast, visible focus states, and
    reduced-motion support.

## 2. Brand palette

### 2.1 Core brand colors

  -----------------------------------------------------------------------
  Token                   Hex                     Intended use
  ----------------------- ----------------------- -----------------------
  Navy 950                `#08111C`               Deepest dark surfaces

  Navy 900                `#0B1623`               Brand navy, sidebar

  Navy 800                `#142538`               Primary light-theme
                                                  action, dark-theme
                                                  surface

  Navy 700                `#203A52`               Hover and elevated navy

  Navy 600                `#344C63`               Supporting navy

  Gold 700                `#A98546`               Darker gold accent

  Gold 600                `#C6A66B`               Main Champagne Gold

  Gold 500                `#D6BC8C`               Mid-tone gold

  Gold 400                `#E7D5AF`               Light champagne

  Gold 100                `#F8F1E4`               Subtle gold-tinted
                                                  surface
  -----------------------------------------------------------------------

### 2.2 Brand usage

-   Navy: navigation, primary actions, major brand surfaces.
-   Champagne Gold: selected states, small highlights, progress details,
    premium accents.
-   Avoid using gold for every button, icon, badge, or chart.
-   Do not use brand gold as a substitute for warning or success colors.

## 3. Theme tokens

### 3.1 Light theme

  Token                  Hex         Usage
  ---------------------- ----------- ---------------------------------
  Primary                `#142538`   Main buttons, active navigation
  Primary hover          `#203A52`   Hover state
  Primary active         `#0B1623`   Pressed state
  Primary foreground     `#FFFFFF`   Text on primary
  Secondary              `#C6A66B`   Brand accent
  Secondary hover        `#B18E50`   Accent hover
  Secondary active       `#A98546`   Accent pressed
  Secondary foreground   `#172033`   Text on gold
  Background             `#F5F6F8`   Application background
  Surface                `#FFFFFF`   Cards, dialogs, panels
  Surface subtle         `#F8F7F3`   Subtle neutral surface
  Surface muted          `#F0F2F5`   Secondary panels
  Surface elevated       `#FFFFFF`   Elevated content
  Surface accent         `#F8F1E4`   Selected gold-tinted areas
  Sidebar                `#0B1623`   Main navigation
  Sidebar foreground     `#F5F7FA`   Sidebar text
  Sidebar muted          `#A8B3C1`   Secondary sidebar text
  Sidebar active         `#203A52`   Active navigation item
  Sidebar accent         `#C6A66B`   Selected accent
  Border                 `#E2E5E9`   Standard border
  Border strong          `#C9CED6`   Emphasized border
  Input border           `#D0D5DD`   Form controls
  Focus ring             `#C6A66B`   Keyboard focus
  Text primary           `#172033`   Main content
  Text secondary         `#667085`   Supporting content
  Text muted             `#98A2B3`   Hints and placeholders
  Text disabled          `#B8C0CC`   Disabled content
  Text inverse           `#FFFFFF`   Text on dark surfaces
  Text link              `#203A52`   Links

### 3.2 Dark theme

  Token                  Hex         Usage
  ---------------------- ----------- ----------------------------
  Primary                `#E7D5AF`   Main accent action
  Primary hover          `#F0E2C5`   Hover state
  Primary active         `#D6BC8C`   Pressed state
  Primary foreground     `#172033`   Text on primary
  Secondary              `#C6A66B`   Brand accent
  Secondary hover        `#D7BB8B`   Accent hover
  Secondary active       `#E7D5AF`   Accent pressed
  Secondary foreground   `#172033`   Text on gold
  Background             `#0B1623`   Application background
  Surface                `#142538`   Cards and panels
  Surface subtle         `#1B3045`   Subtle surface
  Surface muted          `#20364B`   Secondary panels
  Surface elevated       `#243B51`   Elevated content
  Surface accent         `#332E29`   Gold-tinted selected areas
  Sidebar                `#08111C`   Main navigation
  Sidebar foreground     `#F5F7FA`   Sidebar text
  Sidebar muted          `#A8B3C1`   Secondary sidebar text
  Sidebar active         `#1B3045`   Active navigation item
  Sidebar accent         `#E7D5AF`   Selected accent
  Border                 `#293B4E`   Standard border
  Border strong          `#40546A`   Emphasized border
  Input border           `#40546A`   Form controls
  Focus ring             `#E7D5AF`   Keyboard focus
  Text primary           `#F5F7FA`   Main content
  Text secondary         `#B0BBC8`   Supporting content
  Text muted             `#8291A2`   Hints and placeholders
  Text disabled          `#64748B`   Disabled content
  Text inverse           `#172033`   Text on light surfaces
  Text link              `#E7D5AF`   Links

## 4. Semantic colors

Semantic colors communicate system feedback. Keep their meaning
consistent across the application.

  --------------------------------------------------------------------------------------
  State      Light        Light        Light       Dark         Dark         Dark border
             foreground   background   border      foreground   background   
  ---------- ------------ ------------ ----------- ------------ ------------ -----------
  Success    `#15803D`    `#DCFCE7`    `#86EFAC`   `#4ADE80`    `#123323`    `#166534`

  Warning    `#B45309`    `#FEF3C7`    `#FCD34D`   `#FBBF24`    `#3A2B13`    `#854D0E`

  Danger     `#B91C1C`    `#FEE2E2`    `#FCA5A5`   `#F87171`    `#3B1D22`    `#991B1B`

  Info       `#1D4ED8`    `#DBEAFE`    `#93C5FD`   `#60A5FA`    `#172E49`    `#1E40AF`

  Neutral    `#475569`    `#F1F5F9`    `#CBD5E1`   `#CBD5E1`    `#253447`    `#475569`
  --------------------------------------------------------------------------------------

## 5. Role colors

Use role colors for role badges, member labels, permission indicators,
and access-management interfaces. Prefer tinted backgrounds with the
role accent as foreground.

  --------------------------------------------------------------------------
  Role           Light          Light          Dark           Dark
                 foreground     background     foreground     background
  -------------- -------------- -------------- -------------- --------------
  Owner          `#7C3AED`      `#F3E8FF`      `#C4B5FD`      `#352653`

  Admin          `#2563EB`      `#DBEAFE`      `#93C5FD`      `#1D3555`

  Project        `#0E7490`      `#CFFAFE`      `#67E8F9`      `#153B48`
  Manager                                                     

  Team Lead      `#0F766E`      `#CCFBF1`      `#5EEAD4`      `#153D38`

  Employee       `#475569`      `#F1F5F9`      `#CBD5E1`      `#253447`
  --------------------------------------------------------------------------

## 6. Task status colors

  --------------------------------------------------------------------------
  Status         Light          Light          Dark           Dark
                 foreground     background     foreground     background
  -------------- -------------- -------------- -------------- --------------
  Backlog        `#64748B`      `#F1F5F9`      `#94A3B8`      `#253447`

  Todo           `#2563EB`      `#DBEAFE`      `#60A5FA`      `#172E49`

  In Progress    `#0E7490`      `#CFFAFE`      `#67E8F9`      `#153B48`

  In Review      `#7C3AED`      `#F3E8FF`      `#C4B5FD`      `#352653`

  Blocked        `#DC2626`      `#FEE2E2`      `#F87171`      `#3B1D22`

  Completed      `#15803D`      `#DCFCE7`      `#4ADE80`      `#123323`

  Cancelled      `#78716C`      `#F5F5F4`      `#A8A29E`      `#292524`
  --------------------------------------------------------------------------

## 7. Task priority colors

  Priority   Light foreground   Dark foreground
  ---------- ------------------ -----------------
  Critical   `#B91C1C`          `#F87171`
  High       `#C2410C`          `#FB923C`
  Medium     `#B45309`          `#FBBF24`
  Low        `#2563EB`          `#60A5FA`
  None       `#64748B`          `#94A3B8`

Use priority colors consistently in task lists, task detail views,
filters, and board cards. Keep Critical distinct from High.

## 8. Typography system

**Primary font:** Inter\
**Fallback:**
`-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`

  Font weight     Value Usage
  ------------- ------- --------------------------
  Regular           400 Body text
  Medium            500 Labels and controls
  Semibold          600 Headings and card titles
  Bold              700 Strong emphasis

### 8.1 Type scale

  Token      Size Typical usage
  -------- ------ --------------------------
  `xs`       12px Captions, metadata
  `sm`       13px Secondary labels
  `base`     14px Default application text
  `md`       16px Comfortable body text
  `lg`       18px Emphasized body text
  `xl`       20px Small headings
  `2xl`      24px Section headings
  `3xl`      30px Page headings
  `4xl`      36px Display headings

### 8.2 Responsive heading sizes

  Heading     Desktop   Tablet   Mobile
  --------- --------- -------- --------
  Display        40px     36px     30px
  H1             32px     30px     26px
  H2             26px     24px     22px
  H3             22px     20px     18px
  H4             18px     18px     16px

### 8.3 Line heights

-   Headings: 1.2--1.3
-   Body: 1.5
-   Relaxed content: 1.65
-   Labels and captions: 1.4

Use a locally hosted Inter font in production where possible. If using
Google Fonts, configure font-display and suitable fallbacks.

## 9. Spacing system

Use a 4px base spacing scale.

  Token          Value
  ------------ -------
  `space-1`        4px
  `space-2`        8px
  `space-3`       12px
  `space-4`       16px
  `space-5`       20px
  `space-6`       24px
  `space-8`       32px
  `space-10`      40px
  `space-12`      48px
  `space-16`      64px

## 10. Radius, shadows, and motion

### 10.1 Border radius

  Token              Value Usage
  --------------- -------- -------------------------
  `radius-sm`          6px Small labels
  `radius-md`          8px Inputs and buttons
  `radius-lg`         12px Cards and panels
  `radius-xl`         16px Large cards and dialogs
  `radius-2xl`        20px Feature surfaces
  `radius-full`     9999px Pills and avatars

### 10.2 Shadows

  Token    Value
  -------- -----------------------------------
  Small    `0 1px 2px rgb(16 24 40 / 5%)`
  Medium   `0 4px 12px rgb(16 24 40 / 7%)`
  Large    `0 12px 32px rgb(16 24 40 / 10%)`

Use lower-contrast shadows in dark mode. Prefer borders and surface
contrast over strong glow effects.

### 10.3 Motion

  Token   Value
  ------- --------------
  Fast    `150ms ease`
  Base    `200ms ease`
  Slow    `300ms ease`

Respect `prefers-reduced-motion` and avoid unnecessary animations in
dense productivity workflows.

## 11. Layout dimensions

  Element                                     Desktop                    Tablet       Mobile
  ----------------------- --------------------------- ------------------------- ------------
  Sidebar                                       260px   220px or collapsed 76px   Off-canvas
  Collapsed sidebar                              76px                      76px       Hidden
  Header                                         68px                      64px         60px
  Main content padding                       24--40px                  20--24px     12--16px
  Maximum content width     1440px; 1600px ultra-wide                     Fluid        Fluid

## 12. Responsive breakpoints

Use mobile-first CSS. These breakpoints are the project's standard
layout thresholds.

  Range          Device category   Recommended behavior
  -------------- ----------------- ----------------------------------------
  320--374px     Small mobile      Compact spacing, one-column layout
  375--639px     Mobile            One-column content, off-canvas sidebar
  640--767px     Small tablet      Two-column cards, compact navigation
  768--1023px    Large tablet      Adaptive sidebar and two-column grids
  1024--1279px   Desktop           Full dashboard layout
  1280--1535px   Large desktop     Expanded grids and full navigation
  1536px+        Ultra-wide        Centered content with max-width

### 12.1 Responsive layout rules

-   Avoid fixed-width content panels that cause horizontal overflow.
-   Use `minmax(0, 1fr)` for grid columns.
-   Use horizontal scrolling for dense data tables when necessary.
-   Convert multi-column forms to one column on narrow screens.
-   Keep primary actions reachable on mobile.
-   Use an off-canvas navigation drawer on mobile.
-   Maintain touch targets of approximately 44px for key controls.
-   Do not simply shrink desktop tables; provide mobile-specific layouts
    where appropriate.

## 13. Component usage guidelines

  Component                     Recommended styling
  ----------------------------- -------------------------------------------
  Main sidebar                  Deep Navy
  Active navigation             Navy elevated surface with gold indicator
  Primary button, light theme   Navy background, white text
  Primary button, dark theme    Champagne background, dark text
  Secondary button              Gold accent, dark text
  Outline button                Transparent surface and neutral border
  Cards                         Theme surface with subtle border
  Table header                  Subtle neutral surface
  Selected row                  Subtle champagne tint
  Inputs                        Surface background and neutral border
  Focus state                   Visible champagne focus ring
  Role badges                   Role-specific tinted backgrounds
  Status badges                 Status-specific tinted backgrounds
  Destructive actions           Semantic danger colors
  Progress indicator            Navy track with restrained gold fill

## 14. CSS implementation

The following CSS provides the core implementation of the token system.
It is a standalone starting point; component styles can be extended to
match the application's actual component library.

``` css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

:root {
  color-scheme: light;

  /* Brand */
  --brand-navy-950: #08111C;
  --brand-navy-900: #0B1623;
  --brand-navy-800: #142538;
  --brand-navy-700: #203A52;
  --brand-navy-600: #344C63;
  --brand-gold-700: #A98546;
  --brand-gold-600: #C6A66B;
  --brand-gold-500: #D6BC8C;
  --brand-gold-400: #E7D5AF;
  --brand-gold-100: #F8F1E4;

  /* Typography */
  --font-family-base: 'Inter', -apple-system, BlinkMacSystemFont,
    'Segoe UI', sans-serif;
  --font-weight-regular: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;

  --font-size-xs: 0.75rem;
  --font-size-sm: 0.8125rem;
  --font-size-base: 0.875rem;
  --font-size-md: 1rem;
  --font-size-lg: 1.125rem;
  --font-size-xl: 1.25rem;
  --font-size-2xl: 1.5rem;
  --font-size-3xl: 1.875rem;
  --font-size-4xl: 2.25rem;

  --line-height-tight: 1.25;
  --line-height-normal: 1.5;
  --line-height-relaxed: 1.65;

  /* Spacing */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-10: 2.5rem;
  --space-12: 3rem;
  --space-16: 4rem;

  /* Radius */
  --radius-sm: 0.375rem;
  --radius-md: 0.5rem;
  --radius-lg: 0.75rem;
  --radius-xl: 1rem;
  --radius-2xl: 1.25rem;
  --radius-full: 9999px;

  /* Layout */
  --sidebar-width: 260px;
  --sidebar-collapsed-width: 76px;
  --header-height: 68px;
  --container-max-width: 1440px;

  /* Motion and layering */
  --transition-fast: 150ms ease;
  --transition-base: 200ms ease;
  --transition-slow: 300ms ease;
  --z-dropdown: 100;
  --z-sticky: 200;
  --z-sidebar: 300;
  --z-overlay: 400;
  --z-modal: 500;
  --z-toast: 600;

  /* Light theme */
  --color-primary: #142538;
  --color-primary-hover: #203A52;
  --color-primary-active: #0B1623;
  --color-primary-foreground: #FFFFFF;

  --color-secondary: #C6A66B;
  --color-secondary-hover: #B18E50;
  --color-secondary-active: #A98546;
  --color-secondary-foreground: #172033;

  --color-background: #F5F6F8;
  --color-foreground: #172033;
  --color-surface: #FFFFFF;
  --color-surface-subtle: #F8F7F3;
  --color-surface-muted: #F0F2F5;
  --color-surface-elevated: #FFFFFF;
  --color-surface-accent: #F8F1E4;

  --color-sidebar: #0B1623;
  --color-sidebar-foreground: #F5F7FA;
  --color-sidebar-muted: #A8B3C1;
  --color-sidebar-active: #203A52;
  --color-sidebar-accent: #C6A66B;

  --color-border: #E2E5E9;
  --color-border-strong: #C9CED6;
  --color-input-border: #D0D5DD;
  --color-focus-ring: #C6A66B;

  --color-text-primary: #172033;
  --color-text-secondary: #667085;
  --color-text-muted: #98A2B3;
  --color-text-disabled: #B8C0CC;
  --color-text-inverse: #FFFFFF;
  --color-text-link: #203A52;

  /* Semantic */
  --color-success: #15803D;
  --color-success-bg: #DCFCE7;
  --color-success-border: #86EFAC;
  --color-warning: #B45309;
  --color-warning-bg: #FEF3C7;
  --color-warning-border: #FCD34D;
  --color-danger: #B91C1C;
  --color-danger-bg: #FEE2E2;
  --color-danger-border: #FCA5A5;
  --color-info: #1D4ED8;
  --color-info-bg: #DBEAFE;
  --color-info-border: #93C5FD;
  --color-neutral: #475569;
  --color-neutral-bg: #F1F5F9;
  --color-neutral-border: #CBD5E1;

  /* Roles */
  --role-owner: #7C3AED;
  --role-owner-bg: #F3E8FF;
  --role-admin: #2563EB;
  --role-admin-bg: #DBEAFE;
  --role-project-manager: #0E7490;
  --role-project-manager-bg: #CFFAFE;
  --role-team-lead: #0F766E;
  --role-team-lead-bg: #CCFBF1;
  --role-employee: #475569;
  --role-employee-bg: #F1F5F9;

  /* Task statuses */
  --task-backlog: #64748B;
  --task-backlog-bg: #F1F5F9;
  --task-todo: #2563EB;
  --task-todo-bg: #DBEAFE;
  --task-in-progress: #0E7490;
  --task-in-progress-bg: #CFFAFE;
  --task-in-review: #7C3AED;
  --task-in-review-bg: #F3E8FF;
  --task-blocked: #DC2626;
  --task-blocked-bg: #FEE2E2;
  --task-completed: #15803D;
  --task-completed-bg: #DCFCE7;
  --task-cancelled: #78716C;
  --task-cancelled-bg: #F5F5F4;

  /* Priorities */
  --priority-critical: #B91C1C;
  --priority-high: #C2410C;
  --priority-medium: #B45309;
  --priority-low: #2563EB;
  --priority-none: #64748B;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgb(16 24 40 / 5%);
  --shadow-md: 0 4px 12px rgb(16 24 40 / 7%);
  --shadow-lg: 0 12px 32px rgb(16 24 40 / 10%);
  --shadow-card: 0 1px 3px rgb(16 24 40 / 6%);
  --shadow-dropdown: 0 8px 24px rgb(16 24 40 / 10%);
}

[data-theme="dark"] {
  color-scheme: dark;

  --color-primary: #E7D5AF;
  --color-primary-hover: #F0E2C5;
  --color-primary-active: #D6BC8C;
  --color-primary-foreground: #172033;

  --color-secondary: #C6A66B;
  --color-secondary-hover: #D7BB8B;
  --color-secondary-active: #E7D5AF;
  --color-secondary-foreground: #172033;

  --color-background: #0B1623;
  --color-foreground: #F5F7FA;
  --color-surface: #142538;
  --color-surface-subtle: #1B3045;
  --color-surface-muted: #20364B;
  --color-surface-elevated: #243B51;
  --color-surface-accent: #332E29;

  --color-sidebar: #08111C;
  --color-sidebar-foreground: #F5F7FA;
  --color-sidebar-muted: #A8B3C1;
  --color-sidebar-active: #1B3045;
  --color-sidebar-accent: #E7D5AF;

  --color-border: #293B4E;
  --color-border-strong: #40546A;
  --color-input-border: #40546A;
  --color-focus-ring: #E7D5AF;

  --color-text-primary: #F5F7FA;
  --color-text-secondary: #B0BBC8;
  --color-text-muted: #8291A2;
  --color-text-disabled: #64748B;
  --color-text-inverse: #172033;
  --color-text-link: #E7D5AF;

  /* Semantic */
  --color-success: #4ADE80;
  --color-success-bg: #123323;
  --color-success-border: #166534;
  --color-warning: #FBBF24;
  --color-warning-bg: #3A2B13;
  --color-warning-border: #854D0E;
  --color-danger: #F87171;
  --color-danger-bg: #3B1D22;
  --color-danger-border: #991B1B;
  --color-info: #60A5FA;
  --color-info-bg: #172E49;
  --color-info-border: #1E40AF;
  --color-neutral: #CBD5E1;
  --color-neutral-bg: #253447;
  --color-neutral-border: #475569;

  /* Roles */
  --role-owner: #C4B5FD;
  --role-owner-bg: #352653;
  --role-admin: #93C5FD;
  --role-admin-bg: #1D3555;
  --role-project-manager: #67E8F9;
  --role-project-manager-bg: #153B48;
  --role-team-lead: #5EEAD4;
  --role-team-lead-bg: #153D38;
  --role-employee: #CBD5E1;
  --role-employee-bg: #253447;

  /* Task statuses */
  --task-backlog: #94A3B8;
  --task-backlog-bg: #253447;
  --task-todo: #60A5FA;
  --task-todo-bg: #172E49;
  --task-in-progress: #67E8F9;
  --task-in-progress-bg: #153B48;
  --task-in-review: #C4B5FD;
  --task-in-review-bg: #352653;
  --task-blocked: #F87171;
  --task-blocked-bg: #3B1D22;
  --task-completed: #4ADE80;
  --task-completed-bg: #123323;
  --task-cancelled: #A8A29E;
  --task-cancelled-bg: #292524;

  /* Priorities */
  --priority-critical: #F87171;
  --priority-high: #FB923C;
  --priority-medium: #FBBF24;
  --priority-low: #60A5FA;
  --priority-none: #94A3B8;

  /* Shadows */
  --shadow-card: 0 1px 3px rgb(0 0 0 / 20%);
  --shadow-dropdown: 0 8px 24px rgb(0 0 0 / 30%);
}

/* Reset and global styles */
*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  font-family: var(--font-family-base);
  font-size: 16px;
  scroll-behavior: smooth;
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}

body {
  margin: 0;
  min-width: 320px;
  background: var(--color-background);
  color: var(--color-text-primary);
  font-family: var(--font-family-base);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-regular);
  line-height: var(--line-height-normal);
}

button,
input,
textarea,
select {
  font: inherit;
}

:focus-visible {
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
}

/* Responsive typography */
h1, h2, h3, h4, h5, h6 {
  margin: 0;
  color: var(--color-text-primary);
  font-weight: var(--font-weight-semibold);
  line-height: var(--line-height-tight);
}

h1 { font-size: clamp(1.625rem, 2.5vw, 2rem); }
h2 { font-size: clamp(1.375rem, 2vw, 1.625rem); }
h3 { font-size: clamp(1.125rem, 1.5vw, 1.375rem); }
h4 { font-size: 1.125rem; }

.text-xs { font-size: var(--font-size-xs); }
.text-sm { font-size: var(--font-size-sm); }
.text-base { font-size: var(--font-size-base); }
.text-md { font-size: var(--font-size-md); }
.text-lg { font-size: var(--font-size-lg); }
.text-xl { font-size: var(--font-size-xl); }

/* Layout */
.app-container {
  width: min(100% - 48px, var(--container-max-width));
  margin-inline: auto;
}

.app-layout {
  display: grid;
  grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
  min-height: 100vh;
}

.app-sidebar {
  position: sticky;
  top: 0;
  width: var(--sidebar-width);
  height: 100vh;
  overflow-y: auto;
  background: var(--color-sidebar);
  color: var(--color-sidebar-foreground);
  z-index: var(--z-sidebar);
}

.app-main {
  min-width: 0;
  background: var(--color-background);
}

.app-header {
  position: sticky;
  top: 0;
  height: var(--header-height);
  display: flex;
  align-items: center;
  padding-inline: var(--space-6);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  z-index: var(--z-sticky);
}

.app-content {
  width: 100%;
  max-width: var(--container-max-width);
  margin-inline: auto;
  padding: var(--space-6);
}

.responsive-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-5);
}

/* Components */
.card {
  padding: var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-card);
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: 40px;
  padding: 0.625rem 1rem;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-medium);
  transition: background-color var(--transition-fast),
    border-color var(--transition-fast), color var(--transition-fast);
}

.btn-primary {
  background: var(--color-primary);
  color: var(--color-primary-foreground);
}

.btn-primary:hover {
  background: var(--color-primary-hover);
}

.btn-secondary {
  background: var(--color-secondary);
  color: var(--color-secondary-foreground);
}

.btn-secondary:hover {
  background: var(--color-secondary-hover);
}

.btn-outline {
  background: transparent;
  color: var(--color-text-primary);
  border-color: var(--color-border-strong);
}

.btn-outline:hover {
  background: var(--color-surface-subtle);
}

.input {
  width: 100%;
  min-height: 42px;
  padding: 0.625rem 0.875rem;
  background: var(--color-surface);
  color: var(--color-text-primary);
  border: 1px solid var(--color-input-border);
  border-radius: var(--radius-md);
}

.input::placeholder {
  color: var(--color-text-muted);
}

.input:focus {
  outline: none;
  border-color: var(--color-focus-ring);
  box-shadow: 0 0 0 3px
    color-mix(in srgb, var(--color-focus-ring) 20%, transparent);
}

.table-wrapper {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
}

table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

th, td {
  padding: 0.875rem 1rem;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

th {
  background: var(--color-surface-subtle);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
}

/* Small mobile: up to 374px */
@media (max-width: 374px) {
  .app-container { width: calc(100% - 24px); }
  .app-content { padding: var(--space-3); }
  .card { padding: var(--space-3); }
  .responsive-grid { grid-template-columns: 1fr; gap: var(--space-3); }
  .btn { min-height: 38px; padding-inline: 0.75rem; }
}

/* Mobile: 375px–639px */
@media (max-width: 639px) {
  :root { --header-height: 60px; }

  .app-container { width: calc(100% - 32px); }
  .app-layout { grid-template-columns: minmax(0, 1fr); }

  .app-sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: min(280px, 85vw);
    transform: translateX(-100%);
    transition: transform var(--transition-base);
  }

  .app-sidebar.is-open { transform: translateX(0); }
  .app-header { padding-inline: var(--space-4); }
  .app-content { padding: var(--space-4); }
  .responsive-grid { grid-template-columns: 1fr; gap: var(--space-4); }
  .mobile-full-width { width: 100%; }
  .desktop-only { display: none !important; }
}

/* Small tablet: 640px–767px */
@media (min-width: 640px) and (max-width: 767px) {
  .app-layout { grid-template-columns: 76px minmax(0, 1fr); }
  .app-sidebar { width: 76px; }
  .app-content { padding: var(--space-5); }
  .responsive-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

/* Large tablet: 768px–1023px */
@media (min-width: 768px) and (max-width: 1023px) {
  :root { --sidebar-width: 220px; }
  .app-layout { grid-template-columns: var(--sidebar-width) minmax(0, 1fr); }
  .app-sidebar { width: var(--sidebar-width); }
  .app-content { padding: var(--space-5); }
  .responsive-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

/* Desktop: 1024px–1279px */
@media (min-width: 1024px) and (max-width: 1279px) {
  :root { --sidebar-width: 240px; }
  .app-content { padding: var(--space-6); }
  .responsive-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

/* Large desktop: 1280px–1535px */
@media (min-width: 1280px) {
  .app-content { padding: var(--space-8); }
  .responsive-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

/* Ultra-wide: 1536px and above */
@media (min-width: 1536px) {
  :root { --container-max-width: 1600px; }
  .app-content { padding: var(--space-10); }
}

/* Accessibility */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

## 15. Theme switching

Apply the theme attribute to the root HTML element.

``` html
<html data-theme="light">
  <!-- Application -->
</html>
```

For dark mode:

``` html
<html data-theme="dark">
  <!-- Application -->
</html>
```

Use application state or a theme provider to switch the attribute.
Persist the user's theme preference according to the application's
settings strategy.

## 16. Suggested CSS folder structure

``` text
src/
└── styles/
    ├── tokens/
    │   ├── _brand.css
    │   ├── _light-theme.css
    │   ├── _dark-theme.css
    │   ├── _typography.css
    │   └── _spacing.css
    ├── base/
    │   ├── _reset.css
    │   └── _global.css
    ├── layout/
    │   ├── _container.css
    │   ├── _sidebar.css
    │   ├── _header.css
    │   └── _responsive.css
    ├── components/
    │   ├── _buttons.css
    │   ├── _cards.css
    │   ├── _forms.css
    │   ├── _tables.css
    │   ├── _badges.css
    │   └── _modals.css
    └── main.css
```

## 17. Accessibility and implementation checklist

-   [ ] Verify text and interactive color combinations against WCAG AA
    contrast requirements.
-   [ ] Do not rely on color alone to communicate task status, role, or
    priority; include text or icons.
-   [ ] Ensure focus indicators are visible in both themes.
-   [ ] Keep important touch targets approximately 44px or larger.
-   [ ] Test layouts at 320px, 375px, 640px, 768px, 1024px, 1280px, and
    1536px.
-   [ ] Test long workspace, project, team, and task names for wrapping
    and overflow.
-   [ ] Check tables, dialogs, dropdowns, and navigation on narrow
    screens.
-   [ ] Respect reduced-motion preferences.
-   [ ] Prefer locally hosted font files for production reliability and
    performance.
-   [ ] Confirm theme switching updates all component surfaces and
    semantic states.

## 18. Final design standards

  Area                       Standard
  -------------------------- ----------------------------
  Brand identity             Deep Navy + Champagne Gold
  Themes                     Light and Dark
  Primary font               Inter
  Default application text   14px
  Base spacing               4px
  Desktop sidebar            260px
  Collapsed sidebar          76px
  Desktop header             68px
  Mobile header              60px
  Card radius                12--16px
  Input radius               8px
  Button radius              8px
  Motion                     150--300ms
  Content max width          1440px; 1600px ultra-wide
  Responsive strategy        Mobile-first
  Accessibility target       WCAG AA

**Final direction:** Deep Navy should remain the dominant brand color,
Champagne Gold should be used selectively, and neutral surfaces should
carry most content. This creates a premium visual identity while
preserving the clarity required by a workspace and task management
product.
