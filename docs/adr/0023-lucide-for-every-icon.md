# 0023 — Lucide for every icon

- Status: accepted
- Date: 2026-12-08

## Context

Icons came from three places: emoji for the **Sky**, Lucide paths copied into
the tab bar and the player by hand, and Konsta's clear glyph copied into the
sheet. Emoji look different on every phone and cannot be coloured or animated;
hand-copied paths drift from their source. The owner wants one icon set.

## Decision

- Every icon is a `lucide-react` component. Filled ones (play, pause, a saved
  heart) get `fill="currentColor"`.
- Lint fails on a raw `<svg>` in our JSX (`scripts/lint-plugin.mjs`). The vendored
  `src/components/ui/**` and Konsta's own glyphs are exempt, since we do not edit them.
- The sheet's close button is Lucide's outlined `CircleX`, not iOS's filled one,
  which Lucide lacks; Konsta's search field keeps its own.

## Consequences

- A new icon is an import, never a pasted path or an emoji.
- One dependency more, tree-shaken to the icons in use.
