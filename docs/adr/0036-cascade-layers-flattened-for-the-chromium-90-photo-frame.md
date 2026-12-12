# 0036 — Cascade layers flattened at build time for the Chromium 90 photo frame

- Status: accepted; its open gaps are closed by [ADR 0037](0037-a-chrome-90-build-target-for-the-photo-frame.md)
- Date: 2026-12-11

## Context

Bom Time should also run on a photo frame running Android 6, whose only usable browser is Kiwi
from 2021, on Chromium about 90. The frame showed the app unstyled: a serif font and grey
buttons. Tailwind v4 assumes Chrome 111 or later. Its CSS, processed by Next's Lightning CSS,
uses `@layer` (Chrome 99), `oklch`/`lab`/`color-mix()` (Chrome 111) and `:has()` (Chrome 105).
Chromium 90 throws away each `@layer` block whole, and every Tailwind base and utility rule
sits inside one.

The colours were not the problem. Lightning CSS already turns `oklch` and `light-dark()` into
hex, and puts `lab()` and `color-mix()` behind `@supports` with an rgb/hex fallback before
them (all 162 such declarations). Tailwind v4 has no compatibility mode for older browsers.

## Decision

- `@csstools/postcss-cascade-layers` runs after `@tailwindcss/postcss` in `postcss.config.mjs`.
  It removes the `@layer` blocks and keeps their order by raising each rule's specificity
  (`:not(#\#)`).
- No colour plugins and no component changes: the colour fallbacks Lightning CSS writes are
  enough.

## Consequences

- On a real Chromium 90.0.4427 the font, the base colours and the buttons render. On modern
  Chrome, computed styles are identical to before (0 differences over 1742 elements, in light,
  dark and mobile).
- The CSS grows from about 166 KB to 215 KB before compression, because of the specificity
  padding.
- A stylesheet loaded from another file without layers would now lose to Tailwind's utilities,
  where it used to win. Today the only other stylesheet is `next/font`'s `@font-face`.
- Still missing on Chromium 90:
  - `translate`/`scale`/`rotate` (Chrome 104): those transforms and animations do not run.
  - `dvh` (Chrome 108): `min-h-dvh` and the sheet's `h-dvh` fall back to auto height.
  - Alpha colours such as `bg-primary/15` show Tailwind's opaque fallback colour.
  - The `dark:` variant and the **Theme** rely on `:has()`: the frame ignores the Theme and
    follows `prefers-color-scheme`, or shows light.

## Considered Options

- **Another device for the frame**: no code change, but the frame is the hardware the
  household has, and its Android 6 gets no newer browser.
- **Leave the app unchanged**: the frame stays unusable.
- **Fix the colours first** (`@csstools/postcss-oklab-function`,
  `@csstools/postcss-color-mix-function`, the plugins first suggested): they find nothing left
  to convert, and every rule inside `@layer` would still be dropped.
