---
name: "LinGrow AI — Dragon Academy"
description: "Sophisticated collegiate EdTech design system pairing Electric Cobalt and Deep Midnight with Coral and Amber progression accents."
---

## Overview

LinGrow AI — Dragon Academy Edition is an English communication and speaking mastery platform for college students and young professionals. The system blends the precision of a modern SaaS workspace (Linear, Notion) with the emotional warmth and progression craft of an interactive fantasy academy.

The visual personality is **crisp, focused, and aspirational**: clean light and dark surfaces carry high-contrast typography, while selective Midnight-to-Cobalt gradients and Coral/Amber accents highlight Ignis (the academy dragon), active quests, and milestone achievements. Fantasy elements remain architectural and refined—never childish or cluttered.

## Colors

The palette preserves the exact LinGrow AI brand colors while organizing surface, ink, and container roles for coherent Light and Dark themes. All foreground (`on-*`) tokens meet WCAG 2.2 AA contrast (>= 4.5:1 for text, >= 3:1 for UI).

- **Electric Cobalt (`#2456E6`)**: Primary interactive action, active navigation, and focus rings.
- **Deep Midnight (`#10172A`)**: Primary dark ink in light mode and hero atmospheric anchor.
- **Coral (`#FF6B4A`)**: Accent for streaks, speaking callouts, and Ignis energy.
- **Reward Amber (`#FFB020`)**: XP, level badges, and milestone achievements.
- **Success (`#15803D`)** & **Error (`#C62828`)**: Semantic feedback only, always paired with icons and labels.

```yaml
colors:
  electric-cobalt: "#2456E6"
  deep-midnight: "#10172A"
  coral: "#FF6B4A"
  on-coral: "#10172A"
  reward-amber: "#FFB020"
  on-reward-amber: "#10172A"
  success: "#15803D"
  on-success: "#FFFFFF"
  error: "#C62828"
  on-error: "#FFFFFF"
  light:
    primary: "#2456E6"
    on-primary: "#FFFFFF"
    primary-container: "#EFEFFF"
    on-primary-container: "#001551"
    secondary: "#10172A"
    on-secondary: "#FFFFFF"
    secondary-container: "#E2E1ED"
    on-secondary-container: "#141B2E"
    tertiary-container: "#FFEDE9"
    on-tertiary-container: "#3D0600"
    success-container: "#DCFCE7"
    on-success-container: "#14532D"
    warning-container: "#FEF3C7"
    on-warning-container: "#78350F"
    error-container: "#FEE2E2"
    on-error-container: "#7F1D1D"
    background: "#F4F7FB"
    on-background: "#10172A"
    surface: "#FFFFFF"
    on-surface: "#10172A"
    surface-container: "#EEF0F6"
    on-surface-variant: "#454650"
    outline: "#757681"
    outline-variant: "#DCE1EC"
  dark:
    primary: "#6989FF"
    on-primary: "#001551"
    primary-container: "#002681"
    on-primary-container: "#DCE1FF"
    secondary: "#DBE2FC"
    on-secondary: "#141B2E"
    secondary-container: "#293044"
    on-secondary-container: "#DBE2FC"
    tertiary-container: "#630F00"
    on-tertiary-container: "#FFDAD2"
    success-container: "#14532D"
    on-success-container: "#DCFCE7"
    warning-container: "#78350F"
    on-warning-container: "#FEF3C7"
    error-container: "#7F1D1D"
    on-error-container: "#FEE2E2"
    background: "#0B1220"
    on-background: "#F4F7FB"
    surface: "#151F32"
    on-surface: "#F4F7FB"
    surface-container: "#1E293B"
    on-surface-variant: "#BFC6E0"
    outline: "#8990A8"
    outline-variant: "#293044"
```

## Typography

**Instrument Sans** anchors display and headline levels with crisp neo-grotesque authority. **Manrope** handles all body copy, UI labels, and dense learning content with open counters and clear legibility at small mobile sizes. **Red Hat Mono** renders timers, XP figures, and phonetic/transcript readouts with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Sans"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 50px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Instrument Sans"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Manrope"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Manrope"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Manrope"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Manrope"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Manrope"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop (`1280px–1440px`) uses a three-zone workspace shell: a collapsible `248px` left navigation rail, a fluid main content column (`max-w-4xl`), and a `320px` right progression rail. Mobile (`360px–390px`) stacks into a single fluid column with `16px` page gutters, `44px+` touch targets, and a fixed `64px` bottom navigation bar. All spacing derives from an `8px` base unit (`4px` half-step).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering** (`background` -> `surface` -> `surface-container`) paired with crisp `1px` `outline-variant` hairline borders. Interactive cards use subtle tinted elevation (`0 8px 24px -8px rgba(16, 23, 42, 0.08)`) on hover rather than heavy drop shadows. Gradients are reserved exclusively for the Dark Academy Hero Banner, Ignis milestone spotlights, and major progression badges.

## Shapes

Restrained geometric corners keep the interface sharp and modern without bloated pill-everywhere containers.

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

Motion is crisp, tactile, and restrained. Interactive controls respond immediately (`120ms`); panels and dialogs enter with decelerating ease (`240ms`). Only `transform`, `opacity`, and `color` animate. All animations respect `prefers-reduced-motion`.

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
  progress-fill:
    duration: 500ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone**: Encouraging, sharp, collegiate—like a smart mentor, never childish or overly gamified.
- **Capitalisation**: Sentence case across headings, navigation, buttons, and badges.
- **Actions**: Verb-first labels (`Continue lesson`, `Start speaking drill`, `Review 8 words`)—never generic `Submit` or `OK`.
- **Numbers**: Use `tabular-nums` for XP, streaks, percentages, and timers.
- **Feedback**: Always pair success, warning, or error color states with a clear icon and actionable text.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
