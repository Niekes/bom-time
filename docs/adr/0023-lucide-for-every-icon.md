# 0023 — Lucide for every icon

- Status: accepted; the mark of the **Playing** video is lucide-animated's audio lines since 2026-12-10, vendored in `src/components/ui/` ([ADR 0010](0010-audiocn-player-on-base-ui.md))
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
- The sheet's close button is Lucide's `ChevronDown` on glass (ADR 0018); Konsta's
  search field keeps its own clear icon.

## Consequences

- A new icon is an import, never a pasted path or an emoji.
- One dependency more, tree-shaken to the icons in use.

## Considered Options

- **Emoji**: no code, but they look different on every phone and take no
  colour, stroke or motion.
- **Lucide paths copied by hand**: no dependency, but each copy drifts from its
  source and has to be found and fixed on its own.
- **Konsta's glyphs**: they match iOS, but Konsta ships only the few its own
  components draw, so most icons would still come from elsewhere.
