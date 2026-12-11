---
name: "Cerulean Flow"
description: "A calm, trustworthy cerulean-blue design system pairing airy sky surfaces, crisp grotesque-humanist typography, and tactile depth for modern financial and SaaS workspaces."
---

## Overview

Cerulean Flow is a light-first, modern interface system built for clarity, financial trust, and effortless scanning. It pairs deep cerulean blue (`#00507D` / `#0369A1`) with airy ice-tinted surfaces (`#F7F9FE`), restrained slate neutrals, and a crisp rose-coral tertiary accent (`#9C002B` / `#C9003B`) reserved for high-priority alerts and key status moments.

The visual personality is **Friendly Tactile** meets **Corporate Modern**: generous whitespace, soft blue-tinted ambient elevation, and 10px–12px rounded corners keep data-rich screens approachable without sacrificing precision. Designed primarily for responsive web workspaces and mobile companion views, it adapts cleanly across any screen layout.

## Colors

The palette anchors on a deep cerulean primary for primary actions, active navigation, and focus states, supported by cool slate secondary tones and a crisp coral-rose tertiary reserved for destructive or high-attention callouts. Semantic `success` (teal) and `warning` (amber) roles are tuned for clear status differentiation without visual noise.

- **Primary (`#00507D` light / `#94CCFF` dark):** Main CTAs, active tabs, selected states, and key brand moments.
- **Primary Container (`#0369A1`):** Saturated cerulean fill for prominent hero cards, active badges, and primary action containers.
- **Secondary (`#486178` light / `#B0C9E4` dark):** Supporting controls, filter chips, and muted metadata accents.
- **Tertiary (`#9C002B` light / `#FFB3B6` dark):** High-emphasis alerts, promotional highlights, and secondary focal points.
- **Surfaces (`#F7F9FE` base, `#FFFFFF` lowest):** Cool, paper-light canvas with subtle tonal steps (`surface-container-low` through `surface-container-highest`) to separate panels without heavy borders.

```yaml
colors:
  light:
    primary: "#00507D"
    on-primary: "#FFFFFF"
    primary-container: "#0369A1"
    on-primary-container: "#CBE4FF"
    secondary: "#486178"
    on-secondary: "#FFFFFF"
    secondary-container: "#C9E2FE"
    on-secondary-container: "#4C657C"
    tertiary: "#9C002B"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#C9003B"
    on-tertiary-container: "#FFD8D9"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7F9FE"
    on-background: "#191C20"
    surface: "#F7F9FE"
    surface-dim: "#D8DADF"
    surface-bright: "#F7F9FE"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2F3F9"
    surface-container: "#ECEEF3"
    surface-container-high: "#E6E8ED"
    surface-container-highest: "#E0E2E8"
    on-surface: "#191C20"
    surface-variant: "#DCE3ED"
    on-surface-variant: "#40474F"
    outline: "#707881"
    outline-variant: "#C0C7D1"
    inverse-surface: "#2D3135"
    inverse-on-surface: "#EFF1F6"
    inverse-primary: "#94CCFF"
    shadow: "#000000"
    scrim: "#000000"
    success: "#00696E"
    on-success: "#FFFFFF"
    success-container: "#6FF6FD"
    on-success-container: "#002021"
    warning: "#A14002"
    on-warning: "#FFFFFF"
    warning-container: "#FFDBCC"
    on-warning-container: "#351000"
  dark:
    primary: "#94CCFF"
    on-primary: "#003352"
    primary-container: "#0369A1"
    on-primary-container: "#CBE4FF"
    secondary: "#B0C9E4"
    on-secondary: "#193348"
    secondary-container: "#334B62"
    on-secondary-container: "#A2BBD5"
    tertiary: "#FFB3B6"
    on-tertiary: "#68001A"
    tertiary-container: "#C9003B"
    on-tertiary-container: "#FFD8D9"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#101417"
    on-background: "#E0E2E8"
    surface: "#101417"
    surface-dim: "#101417"
    surface-bright: "#36393E"
    surface-container-lowest: "#0B0F12"
    surface-container-low: "#191C20"
    surface-container: "#1D2024"
    surface-container-high: "#272A2E"
    surface-container-highest: "#323539"
    on-surface: "#E0E2E8"
    surface-variant: "#40474F"
    on-surface-variant: "#C0C7D1"
    outline: "#8A919A"
    outline-variant: "#40474F"
    inverse-surface: "#E0E2E8"
    inverse-on-surface: "#2D3135"
    inverse-primary: "#006399"
    shadow: "#000000"
    scrim: "#000000"
    success: "#4CD9E1"
    on-success: "#003739"
    success-container: "#004F53"
    on-success-container: "#6FF6FD"
    warning: "#FFB694"
    on-warning: "#571F00"
    warning-container: "#7B2F00"
    on-warning-container: "#FFDBCC"
```

## Typography

Cerulean Flow pairs **Bricolage Grotesque** for expressive, high-character headlines with **Cabin** for warm, legible humanist body copy and **DM Mono** for tabular figures, balances, timestamps, and code identifiers.

- Use `font-headline` (`Bricolage Grotesque`) for `display-*` and `headline-*` levels with tight tracking.
- Use `font-body` (`Cabin`) for `title-*`, `body-*`, and `label-*` levels to ensure comfortable reading at small sizes.
- Use `font-mono` (`DM Mono`) with `tabular-nums` for financial amounts, percentages, IDs, and table metrics.

```yaml
typography:
  display-lg:
    fontFamily: "Bricolage Grotesque"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 54px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Bricolage Grotesque"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  display-md:
    fontFamily: "Bricolage Grotesque"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Bricolage Grotesque"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Bricolage Grotesque"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Bricolage Grotesque"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Cabin"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Cabin"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0.1px
  body-lg:
    fontFamily: "Cabin"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Cabin"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0.1px
  body-sm:
    fontFamily: "Cabin"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.15px
  label-lg:
    fontFamily: "Cabin"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Cabin"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Cabin"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "DM Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "DM Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a **12-column Fluid Grid** on mobile and tablet (`< 1024px`) and a **Fixed-Max-Width Grid** (`max-width: 1280px`) on desktop, anchored by a strict `8px` spacing scale (with a `4px` half-step for tight icon-to-label pairing).

- **Component internal padding** stays within `gutter-xs` (`4px`) to `gutter-lg` (`24px`).
- **Page and section rhythm** uses `gutter-lg` (`24px`), `gutter-xl` (`32px`), and `section` (`48px`) so macro layout gaps never collapse into component internals.
- **Responsive reflow:** Multi-column card grids stack to 1 column below `640px`, 2 columns at `768px`, and 3–4 columns at `1024px+`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Cerulean Flow uses **Tonal Layers** paired with **Soft Blue-Tinted Ambient Shadows** rather than heavy drop shadows or stark 1px black borders.

- **Base Canvas vs. Cards:** Place primary content cards (`surface-container-lowest`, `#FFFFFF`) over the cool `surface` (`#F7F9FE`) or `surface-container-low` (`#F2F3F9`) background.
- **Ambient Shadow:** Elevated cards and interactive popovers use a diffused cerulean-tinted shadow (`0 4px 20px -2px rgba(0, 80, 125, 0.08), 0 1px 4px -1px rgba(0, 80, 125, 0.04)`) and an optional subtle `1px` `outline-variant` border at low opacity.
- **Flat Controls:** Inline chips, table rows, and secondary containers rely on tonal background shifts (`surface-container` / `surface-container-high`) with zero shadow.

## Shapes

Corner radii are **Friendly Tactile**: structured enough for data tables and forms, soft enough to feel approachable.

- **Buttons & Inputs:** `10px` (`DEFAULT`) for primary controls, inputs, and select fields.
- **Cards & Modals:** `12px` (`md`) for standard cards and `16px` (`lg`) for featured panels and dialogs.
- **Badges & Chips:** `full` (`9999px`) for status pills, filter chips, and avatars; `sm` (`6px`) for compact table tags or checkboxes.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, calm, and purposeful. Small state changes resolve immediately so the UI feels responsive, while drawers and modals decelerate smoothly into place.

- **What moves:** Button hover/press states, focus rings, tab indicators, and overlay entrances/exits. Data tables, static cards, and navigation chrome remain anchored.
- **Restraint:** Always honor `prefers-reduced-motion: reduce` by collapsing durations to `0ms`. Animate only `transform` and `opacity`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, direct, and transparent—reassuring without being casual or wordy. Prefer `"Transfer scheduled for tomorrow"` over `"Awesome! Your money is on its way!"`.
- **Capitalisation:** Sentence case for all headings, labels, navigation items, and button copy (e.g., `"Send transfer"`, `"Account balance"`). Reserve Title Case only for proper nouns.
- **Button and action labels:** Use concise verb + noun phrases naming the outcome (`"Save changes"`, `"Export statement"`, `"Add recipient"`), never generic `"OK"` or `"Submit"`.
- **Empty & error states:** State what happened clearly in one sentence and pair it with a single concrete next action (`"No transactions match your filters. Clear filters to see all activity."`).
- **Numbers, dates, and units:** Render currency, percentages, and IDs in `DM Mono` with `tabular-nums`. Format dates as `MMM D, YYYY` (e.g., `Dec 11, 2026`) and relative times concisely (`2h ago`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
