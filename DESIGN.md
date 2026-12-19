---
name: WhatXWords
description: Cartographic field-instrument interface for deterministic 2, 3, 5, and 6-word global addressing.
colors:
  paper: "#fbfaf7"
  paper-subtle: "#f2efe9"
  paper-border: "#d8d2c6"
  ink: "#14191f"
  ink-muted: "#475569"
  pine: "#065f46"
  pine-tint: "#ecfdf5"
  ochre: "#9a3412"
  ochre-tint: "#fff7ed"
  cobalt: "#1e40af"
  cobalt-tint: "#eff6ff"
  crimson: "#9f1239"
  crimson-tint: "#fff1f2"
  map-ground: "#e6eef4"
  selection: "#fde68a"
typography:
  display:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.35
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  button-heal:
    backgroundColor: "{colors.pine}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  card-floating:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "16px"
---

# Design System: WhatXWords

## Overview

**Creative North Star: "The Pocket Survey Atlas"**

WhatXWords sits on top of a live global map as a tactile, sun-legible cartographic instrument—warm off-white rag paper (`#fbfaf7`) anchored by crisp charcoal ink (`#14191f`) and semantic survey inks (botanical pine for verified Reed-Solomon math, burnt ochre for comedy modes, survey cobalt for global scenes). Every floating surface uses restrained structural shadows and hairline warm-stone borders so the map remains the hero.

**Key Characteristics:**
- Warm survey-paper surfaces (`#fbfaf7`) that stay crisp over both street maps and satellite imagery.
- Guaranteed WCAG AA/AAA text contrast (≥ 5.0:1 across all buttons, tabs, badges, and input placeholders).
- Geometric display typography (`Space Grotesk`), readable UI copy (`Plus Jakarta Sans`), and tabular monospace (`JetBrains Mono`) strictly reserved for addresses, Plus Codes, and coordinates.
- Full keyboard operability with crisp focus rings and zero decorative eyebrow kickers.

## Colors

Warm rag-paper neutrals paired with high-contrast mapmaking inks.

### Primary & Semantic Modes
- **Survey Ink** (`#14191f`): Primary text, active buttons, brand mark, and high-emphasis address tokens.
- **Botanical Pine** (`#065f46` on `#fbfaf7`, `#ffffff` on `#065f46`, **7.7:1**): `w5` Self-Healing Reed-Solomon parity word, verified checkmarks, and Heal Lab CTA.
- **Burnt Ochre** (`#9a3412` on `#fbfaf7` / `#fff7ed`, **6.8:1**): `w6f` 6-word comedy and `w3f` 3-word town roast highlights and active cell overlay.
- **Survey Cobalt** (`#1e40af` on `#fbfaf7` / `#eff6ff`, **7.6:1**): `w5s` Global Scenes accent and links.
- **Signal Crimson** (`#9f1239` on `#fff1f2`, **7.4:1**): Checksum error detection alerts and WhatTwo infeasibility notices.

### Neutral
- **Rag Paper** (`#fbfaf7`): Primary floating card, search bar, and modal surface.
- **Linen Tint** (`#f2efe9`): Recessed mode-tab track, tappable word-copy well, and secondary control hover fills.
- **Warm Hairline** (`#d8d2c6`): Crisp 1px borders that separate floating chrome from bright map tiles.
- **Slate Ink** (`#475569` on `#fbfaf7`, **6.9:1**): Secondary metadata, inactive tab labels, and input placeholders.

**The Sun-Legible Contrast Rule.** Every interactive text label, placeholder, and mode badge must clear **≥ 4.5:1** contrast against its actual rendered surface (including warm paper and linen tracks)—never ship `slate-400` placeholders or mid-amber/mid-emerald text on light backgrounds.

## Typography

**Display:** `Space Grotesk` — crisp geometric clarity for brand mark, modal titles, and landmark headers.
**Body:** `Plus Jakarta Sans` — clean, open counters for UI labels, buttons, and explanations.
**Mono:** `JetBrains Mono` with `font-variant-numeric: tabular-nums` — reserved strictly for X-word addresses, Plus Codes, GPS coordinates, and $\mathbb{F}_{3079}$ syndrome math.

## Layout

Full-viewport map (`100dvh × 100vw`) with three non-overlapping floating anchors respecting device safe-area insets:
1. **Top bar**: Brand badge left, auto-detecting Search/Heal input center (`max-w-xl`, `16px` mobile floor preventing iOS auto-zoom), and Shuffle / Heal Lab / X-Lab actions right (kept single-line with `whitespace-nowrap`, compact on `< 640px`).
2. **Bottom-left Address Card**: Fixed desktop width `440px` (`left-3 right-3` full-width on mobile with `env(safe-area-inset-bottom)`), keeping the 5-mode switcher, fixed-height `min-h-[96px]` tappable Word Well, and primary Copy Link + Heal + QR + More row stable across all 2/3/5/6-word modes without layout shift.
3. **Right Map Rail**: Geolocation and Street/Satellite toggle positioned clear of the mobile address card.
4. **Print Field Card (`@media print`)**: Hides map chrome and formats the active location card as a portable black-and-white field sheet.

## Elevation & Depth

Soft directional shadows (`0 12px 32px -8px rgba(20, 25, 31, 0.18), 0 2px 6px rgba(20, 25, 31, 0.08)`) paired with 1px `#d8d2c6` borders so floating panels separate cleanly over satellite imagery without heavy blur halos.

## Shapes

Consistent radii: `8px` (`rounded-lg`) for inner tabs and secondary actions, `12px` (`rounded-xl`) for buttons and word well, `16px` (`rounded-2xl`) for floating cards and dialogs.

## Components

- **`AtlasButton` (`src/components/ui/AtlasButton.jsx`)**: Shared tactile button primitive (`primary`, `pine`, `pine-soft`, `secondary`, `linen`, `icon`, `icon-linen`) enforcing `>=44px` touch targets, `whitespace-nowrap`, and subtle `active:scale-[0.98]` feedback.
- **`AtlasDialog` (`src/components/ui/AtlasDialog.jsx`)**: Shared modal shell (`role="dialog"`, `aria-modal="true"`, `Escape` close, `44px` close button) that adapts into a thumb-friendly bottom sheet with a drag handle and safe-area padding on `< 640px` viewports and a centered rag-paper modal on desktop. Lazy-loaded with `React.lazy()`.
- **`StatusBanner` (`src/components/ui/StatusBanner.jsx`)**: Shared semantic status callout (`pine`, `crimson`, `ochre`, `neutral`) with high-contrast borders and icon alignment.
- **Mode Switcher (`role="tablist"`)**: Five equal segments (`6w Funny`, `3w Roast`, `5w Heal`, `5w Scene`, `2w Coarse`) in a `#f2efe9` track; active segment lifts in `#fbfaf7` with `#14191f` text and crisp border.
- **Word Well**: Tappable recessed `#f2efe9` container (`min-h-[96px]`) displaying the X-word phrase in `JetBrains Mono` with semantic word emphasis, toggleable slot role labels (`R` shortcut), and pine-bordered copy confirmation.

## Do's and Don'ts

- **Do** preserve `44×44px` minimum touch targets on mobile icon controls and crisp `2px solid #14191f` `:focus-visible` outlines.
- **Do** support `prefers-reduced-motion` with instant opacity/border transitions instead of motion transforms.
- **Don't** place eyebrow pill kickers above modal headings (`craft-floor.md` ban).
- **Don't** use generic Inter, `slate-400` placeholders, or sub-4.5:1 colored badges on light surfaces.
