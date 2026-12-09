# 0014 — Konsta UI first, shadcn where Konsta has nothing, both behind App*

- Status: accepted
- Date: 2026-12-07

## Context

ADR 0013 gave Bom Time an iOS look with a hand-built tab bar, back bar, chips
and glass. Konsta UI (`konsta`, MIT) ships those as iOS 26 components with
their own glass and safe-area handling, so the look comes from a library
instead of our own code. shadcn stays for what Konsta lacks.

## Decision

- **Konsta first.** A UI part comes from Konsta whenever it has one, in its
  `ios` theme only. shadcn (`src/components/ui/`) is the fallback, today for
  `Skeleton`. The player (ADR 0010) stays, because Konsta
  has no player. Its sheet is Konsta's, as a native dialog (ADR 0018). The
  Saved Playlists use audiocn's `TrackList` too (amended 2026-12-09, from the
  owner), so they look like the videos of a **Playlist** (ADR 0010).
- **One wrapper, one surface.** `AppRoot` (Konsta's `App`, theme `ios`,
  safe areas) wraps the whole app. Pages and features import only the `App*`
  components in `src/components/`; lint (`vite.config.ts`) fails on a direct
  `konsta` or `@/components/ui` import anywhere else. Konsta's components carry no
  `"use client"`, so every `App*` that renders one is a client component.
- **Our tokens win.** `globals.css` loads Konsta's theme before our
  `@theme inline`, so `primary` means our colour in both libraries, and
  Konsta's iOS surfaces, glass and font point at our tokens. Konsta reads its
  brand colour only as hex: `--color-brand-primary` mirrors the light
  `--primary`, and `globals.test.ts` keeps the two equal.
- **Dark follows the user's Theme.** Konsta's `dark` variant wants a `.dark`
  class; we redefine it from `<meta name="color-scheme">` for both libraries
  (ADR 0017).
- **The page scrolls, not Konsta's `Page`**, so tapping the status bar still
  scrolls to the top. Main pages keep their large title in the page.
- Konsta's English defaults (Back, Cancel, Clear) are passed translated, and
  overlays get `role="dialog"`, Escape and focus return in their `App*`
  wrapper when one is added. iOS has no touch ripple (Konsta draws it only in
  its Material theme), so none is used.
- The search field is Konsta's Searchbar, whose input is named `search`:
  search pages are `/music/search?search=…`.

## Considered Options

- **Material theme for the touch ripple**: rejected, it gives up the iOS look.
- **A `.dark` class set by an inline script**: not needed once the variant
  reads the color-scheme meta (ADR 0017).
- **Konsta's Sheet for Playing, with our own swipe and focus trap**: more own
  code than keeping a drawer library; ADR 0018 took Konsta's Sheet without the swipe.
