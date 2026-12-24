---
name: Cuadra
description: Obsidian Night Shift for the authenticated app; Pure Matte graphite for the public landing. Brand teal marks action, totals, and live state.
colors:
  canvas: '#14181d'
  surface: '#1c2229'
  elevated: '#262e37'
  sidebar: '#10141a'
  ink: '#e6edf3'
  muted-ink: '#93a1ae'
  line: '#2e3843'
  action: '#5eead4'
  action-ink: '#06201b'
  highlight: '#7dd3fc'
  highlight-ink: '#062033'
  success: '#6ee7b7'
  success-surface: '#14352b'
  warning: '#fcd34d'
  warning-surface: '#3a2f12'
  destructive: '#fca5a5'
  danger-surface: '#3b1d1d'
  landing-canvas: '#111315'
  landing-card: '#181b20'
  landing-elevated: '#1d2128'
  landing-ink: '#f5f7fa'
  landing-muted: '#9ca3af'
  landing-muted-soft: '#a1a8b3'
  landing-line: 'rgba(255, 255, 255, 0.08)'
  landing-primary: '#14b8a6'
  landing-brand: '#5eead4'
  landing-deep: '#0f766e'
  landing-tint: '#132b2b'
  landing-amber: '#f2b33d'
  print-band: '#0f766e'
typography:
  display:
    fontFamily: "'Space Grotesk', 'Plus Jakarta Sans', system-ui, sans-serif"
    fontWeight: 600
  heading:
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
    fontWeight: 700
  body:
    fontFamily: "'Inter', system-ui, sans-serif"
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.625
  landing-display:
    fontFamily: "var(--font-landing-display), 'Space Grotesk', system-ui, sans-serif"
    fontWeight: 600
  landing-body:
    fontFamily: "var(--font-landing-sans), 'IBM Plex Sans', system-ui, sans-serif"
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.625
  landing-mono:
    fontFamily: "var(--font-landing-mono), 'JetBrains Mono', ui-monospace, monospace"
    fontWeight: 500
  label:
    fontFamily: "'Inter', system-ui, sans-serif"
    fontSize: '0.875rem'
    fontWeight: 600
rounded:
  sm: 'calc(0.625rem - 4px)'
  md: 'calc(0.625rem - 2px)'
  lg: '0.625rem'
  xl: '0.75rem'
  control: '0.75rem'
spacing:
  xs: '4px'
  sm: '8px'
  md: '16px'
  lg: '24px'
  xl: '32px'
  page: '24px'
components:
  button-primary:
    backgroundColor: '{colors.action}'
    textColor: '{colors.action-ink}'
    rounded: '{rounded.control}'
    height: '36px'
    padding: '8px 16px'
  button-primary-hover:
    backgroundColor: '{colors.action}'
  button-secondary:
    backgroundColor: '{colors.elevated}'
    textColor: '{colors.ink}'
    rounded: '{rounded.control}'
    height: '36px'
  input:
    backgroundColor: '{colors.elevated}'
    textColor: '{colors.ink}'
    rounded: '{rounded.lg}'
    height: '36px'
    padding: '4px 12px'
  card:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.ink}'
    rounded: '{rounded.lg}'
    padding: '24px'
  landing-cta:
    backgroundColor: '{colors.landing-primary}'
    textColor: '{colors.action-ink}'
    rounded: '1rem'
    height: '44px'
---

# Design System: Cuadra

## Overview

**Creative North Star: "The Night Counter"**

Cuadra is a Venezuelan/LATAM counter system: a cashier, a stock drawer, and a ledger that have to stay readable under shop lighting and on a cheap laptop. The authenticated product is **Obsidian Night Shift** — matte graphite surfaces, 1px hairlines, and one brand teal that means action, totals, and live state. Depth comes from stacked surfaces (`#14181d` → `#1c2229` → `#262e37`), not from glow.

The public landing is a sibling skin, **Pure Matte**, scoped under `.landing`. It uses a darker graphite canvas (`#111315`), Space Grotesk for display, IBM Plex Sans for UI, and JetBrains Mono for figures. Login and the dashboard keep Obsidian tokens. Landing tokens never leak into the app.

Live tokens live in `frontend/src/app/globals.css`. The app is dark-only (`forcedTheme="dark"` in `frontend/src/providers/theme-provider.tsx`). Older Soft Tech / light-mode notes in `.spec/UI-UX/design-system.md` are stale relative to the shipped CSS; when they disagree, follow `globals.css` and this file.

**Key Characteristics:**

- Matte graphite layering and hairline borders; brand teal (`#5eead4` in-app, `#14b8a6` on the landing) is jewelry, not a wash.
- Operate screens stay dense, keyboard-first, and quiet. Marketing may use longer cinematic reveals.
- Financial figures always use `tabular-nums`. Spanish-first copy goes through i18n.
- No neon spotlights, aurora blobs, cyber grids, purple-to-blue SaaS gradients, or decorative glow.

## Colors

The palette is a cool graphite field with one teal voice. Semantic colors stay muted enough to sit on dark cards.

### Primary

- **Brand Teal / Action** (`#5eead4`): in-app primary, ring, sidebar active, success toasts, KPI emphasis, landing highlight (`Todo cuadra.`, totals). Ink on this fill is `#06201b`.
- **Landing CTA Teal** (`#14b8a6`): landing primary buttons, progress, focus outline, success. Hover on the access CTA lightens toward `#2dd4bf`.
- **Deep Teal** (`#0f766e`): print report bands, landing support fill, tinted pills (`#132b2b`).

### Secondary

- **Highlight Sky** (`#7dd3fc`): informational accent, chart-2, info toasts. Ink `#062033`.
- **Success Mint** (`#6ee7b7`) on `#14352b`.
- **Warning Gold** (`#fcd34d`) on `#3a2f12`. Landing BCV / low-stock amber is `#f2b33d`.
- **Destructive** (`#fca5a5`) on `#3b1d1d`.

### Neutral

- **Canvas** (`#14181d`): app background.
- **Surface / Card** (`#1c2229`): cards, header, popovers, toasts.
- **Elevated** (`#262e37`): inputs, muted fills, table header, hover.
- **Sidebar** (`#10141a`): 232px desktop rail.
- **Ink** (`#e6edf3`) and **Muted ink** (`#93a1ae`).
- **Line** (`#2e3843`): hairline borders.
- **Landing canvas** (`#111315`), **landing card** (`#181b20`), **landing elevated** (`#1d2128`), **landing ink** (`#f5f7fa`), **landing muted** (`#9ca3af` / `#a1a8b3`), **landing hairline** (`rgba(255,255,255,0.08)`).

### Named Rules

**The Teal Is Action Rule.** Brand teal fills the primary button, the active nav rail, the live BCV pill, and financial emphasis. It does not paint large backgrounds or decorative blobs.

**The Two Skins Rule.** `.landing` owns Pure Matte. `:root` / `.dark` / `.marketing` own Obsidian Night Shift. Do not mix landing hex values into dashboard components.

**The Hairline Rule.** Separation is a 1px border (`#2e3843` in-app, `rgba(255,255,255,0.08)` on the landing), not a drop-shadow stack.

## Typography

**App Display / Brand:** Space Grotesk (`--font-brand`) for the Cuadra mark.
**App Heading:** Plus Jakarta Sans (`--font-heading`, weight 700) for titles.
**App Body:** Inter (`--font-sans`) for UI, tables, forms, and body.
**Landing Display:** Space Grotesk via `--font-landing-display`.
**Landing Body:** IBM Plex Sans via `--font-landing-sans`.
**Landing Figures:** JetBrains Mono via `--font-landing-mono`, always `tabular-nums`.

The landing loads those three families in `frontend/src/app/(marketing)/layout.tsx`. The app loads Inter, Plus Jakarta Sans, and Space Grotesk from the Google Fonts import in `globals.css`.

### Hierarchy

- **Display** (landing hero / login, ~2.25–3rem, tight leading): marketing and auth only.
- **Headline** (`text-2xl` / 1.5rem, bold): dashboard page title, rendered by the layout — feature pages do not add a second `<h1>`.
- **Title** (`text-lg`, semibold): card and modal titles.
- **Body** (`text-sm`, relaxed leading): tables, forms, descriptions. Long copy stays near 65ch.
- **Label** (`text-sm`, semibold): field labels and column headers.
- **Numeric** (`tabular-nums`, often mono on landing): money, BCV, stock, control numbers. Right-align currency in tables.

## Layout

Operate screens use the dashboard shell: 232px always-expanded sidebar (`#10141a`), 54px header with breadcrumbs, ⌘K search, live BCV pill, sync status, and Abrir POS. Content padding is `p-6` or `px-6 py-4`. CRUD pages follow Toolbar + `DataTable` + `SlideForm` + `ConfirmDialog`. Directory and inventory pages use KPI strip + dense table + right drawer.

Spacing rhythm: `gap-2` inline, `gap-4` cards and form rows, `gap-6` sections, `gap-8` modules. Page containers: `max-w-6xl` lists, `max-w-4xl` dense forms, `max-w-md` auth. POS is a two-column split on `lg+` with a ~392px cart rail; on small screens the cart stays in-pane.

Breakpoints follow Tailwind: `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536. Below `md`, the sidebar becomes a hamburger overlay.

Landing layout is a sticky matte nav, split hero (slogan + live POS preview), then Cómo funciona, bento, Un día con Cuadra, trust, pricing, FAQ, CTA, footer.

## Elevation & Depth

Obsidian is mostly flat. Cards, tables, alerts, and bento items take a 1px border, `--radius`, and a short structural shadow (`0 1px 2px rgb(0 0 0 / 0.28)`). Menus lift with `0 8px 24px rgb(0 0 0 / 0.4)`. Dialogs, sheets, and SlideForm panels use `0 16px 40px rgb(0 0 0 / 0.45)`. Overlays are `rgb(8 10 13 / 0.64)` with `blur(4px)`.

Landing cards sit on `#181b20` / `#1d2128` with hairlines and no neon bloom. The Entrar CTA may use a single teal border sweep on hover; reduced motion collapses that to a static `#14b8a6` ring.

### Shadow Vocabulary

- **card-rest:** `0 1px 2px rgb(0 0 0 / 0.28)` — cards, tables, alerts.
- **menu-lift:** `0 8px 24px rgb(0 0 0 / 0.4)` — dropdowns, selects, tooltips.
- **panel-lift:** `0 16px 40px rgb(0 0 0 / 0.45)` — dialog, sheet, SlideForm.
- **cta-press:** `0 1px 2px rgb(0 0 0 / 0.28)` on `.neo-cta`.

### Named Rules

**The Matte Depth Rule.** Raise a surface by stepping canvas → card → elevated. Do not add colored glows, aurora meshes, or grid overlays to fake depth.

## Shapes

`--radius` is `0.625rem` (10px). shadcn maps `rounded-lg` / `rounded-xl` to that token. Buttons and many controls use `rounded-xl` (12px). Landing CTAs use `rounded-2xl`. Pills are fully rounded. Borders stay 1px. Focus is a teal ring (`--ring` `#5eead4` in-app, `#14b8a6` on the landing) with offset, never a removed outline.

## Components

Reuse `frontend/src/components/ui/*`. Do not invent parallel primitives.

### Buttons

Primary is teal fill (`#5eead4`) with `#06201b` ink, `h-9`, `rounded-xl`, medium 14px label. Hover is `bg-primary/90`. Secondary and outline sit on elevated graphite with a hairline. Destructive uses `#3b1d1d` / `#fca5a5`. Icon-only buttons need `aria-label`. Landing primary is `#14b8a6` on `#06201b`, height 44px.

### Inputs / Selects

Height 36px, elevated fill, hairline, `rounded-xl`. Focus: border `--ring` and `0 0 0 3px` teal at 28% mix. Labels sit above the field. Native `<select>` and raw unstyled inputs are out of system. Menus portal above chrome (`z-[120]`; tooltips `z-[130]`; toasts `140`).

### Cards

`data-slot="card"`: surface fill, hairline, `--radius`, 24px padding, no decorative shadow in the React primitive; globals.css adds the short rest shadow. Nest at most two card levels. Muted calculation blocks use `rounded-lg border bg-muted/30 p-4`.

### Navigation

Desktop sidebar 232px, groups Operaciones / Catálogo / Finanzas / Sistema. Active item: teal-tinted fill, teal icon, inset 3px teal rail (`.neo-nav-active`). Header holds breadcrumbs, command search, BCV, sync, Abrir POS.

### Signature: POS counter

Keyboard-first search with autofocus, category chips, product grid, pinned cart, payment pills, dual Bs./USD totals. No wizard. Offline sale still looks like a live counter.

### Signature: Landing POS preview

Interactive ticket on Pure Matte, dual currency, “Cuadrado” badge. Demo BCV is labeled as demo, never as the live rate.

## Do's and Don'ts

### Do:

- **Do** read colors, type, and radii from `frontend/src/app/globals.css` and the primitives in `frontend/src/components/ui/`.
- **Do** keep the app on Obsidian Night Shift and the public homepage on `.landing` Pure Matte.
- **Do** use Brand Teal (`#5eead4` / `#14b8a6`) for primary actions, active nav, and financial emphasis.
- **Do** set money and aligned figures in `tabular-nums`.
- **Do** keep dashboard motion ≤200ms and gate every animation with `prefers-reduced-motion`.
- **Do** follow `.spec/UI-UX/patterns.md` for adopted layouts, empty/loading/error states, and rejected patterns.

### Don't:

- **Don't** add neon glows, aurora blobs, cyber grids, purple gradients, or glassmorphism.
- **Don't** leak landing tokens into the dashboard, or dashboard Inter into landing display type.
- **Don't** invent a light Soft Tech restyle; the shipped theme is dark-only.
- **Don't** nest cards more than two levels, stack sheets, or add a feature-page `<h1>`.
- **Don't** use POS wizards, floating labels as the default, or native form controls.
- **Don't** treat `.spec/UI-UX/design-system.md` color tables as current when they disagree with `globals.css`.
