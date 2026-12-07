# 0010 — The Music player from audiocn, on Base UI next to Radix

- Status: accepted
- Date: 2026-12-05

## Context

**Music** gets a Spotify-like layout: **Playing** keeps playing while the
user moves around the app, with a mini bar on every page and a full view
behind it. The owner wants the player built from audiocn
(https://www.audiocn.dev), a shadcn-style registry of audio components. Its
components are built on Base UI (`@base-ui/react`), while every other shadcn
component here uses Radix (`radix-ui`).

## Decision

- Add the `@audiocn` registry to `components.json` and install only
  `audio-player` with `pnpm dlx shadcn add`. The list a video plays from stays
  our own (`PlaylistVideos`), so `track-list` is not installed.
- audiocn's player plays an `<audio>` it creates itself, but Playing plays
  a `<video>` through shaka-player. `useMediaController` adapts that element to
  audiocn's controller, and the player always takes it from outside.
- As installed, audiocn fails this repo's gates (`exactOptionalPropertyTypes`,
  lint). With the owner's approval it is patched by hand: `audio-player.tsx`
  keeps only the controlled mode, drops the volume control and splits two
  functions fallow finds too complex, and its helpers
  in `src/lib/audio/` and `src/lib/hooks/use-audio-player.ts` keep only what
  the player uses. `audio-player.tsx` and
  `use-audio-player.ts` say where they differ.
- Base UI is accepted for this player only. Radix stays the default for every
  other component. The player's full view is no longer Base UI's `Drawer`
  but Konsta's Sheet as a native dialog (ADR 0018).
- The **Playing View** takes the look of audiocn's own player card
  (https://audiocn.dev/docs/components/audio-player), frame included, so not a
  Konsta card: the cover, title and channel, the seek bar between the times,
  and its controls centred. It has no volume and no repeat; previous and next
  sit around the 10-second skips, and Shuffle takes the volume's place.

Rejected: rebuilding audiocn's look by hand on Radix (more code we own, and it
drifts from upstream). Rejected for the full view: vaul (unmaintained since
2024, and it unmounts its content on close).

## Consequences

The app ships two primitive libraries, so the bundle grows by what the player
pulls in from Base UI. Running `shadcn add @audiocn/audio-player` again
overwrites the patches: reapply them, or the typecheck fails. Replacing the
player later means rewriting its controls, not just restyling them. A new
non-player component that tempts anyone toward Base UI is a reason to revisit this ADR, not to follow it.
