# 0010 — The Music player from audiocn, on Base UI next to Radix

- Status: accepted; Playing's `<video>` plays a file in memory, not through shaka-player, since [ADR 0028](0028-music-plays-whole-files.md)
- Date: 2026-12-05

## Context

**Music** gets a Spotify-like layout: **Playing** keeps playing while the
user moves around the app, with a mini bar on every page and a full view
behind it. The owner wants the player built from audiocn
(https://www.audiocn.dev), a shadcn-style registry of audio components. Its
components are built on Base UI (`@base-ui/react`), while every other shadcn
component here uses Radix (`radix-ui`).

## Decision

- Add the `@audiocn` registry to `components.json` and install
  `audio-player` and `track-list` with `pnpm dlx shadcn add`. The list a video
  plays from was our own at first; since 2026-12-08 `PlaylistVideos` draws it
  with audiocn's `TrackList` (amended, from the owner): the Playing View lists
  the videos in the order they play, Shuffle included, and the playing one
  carries a mark over its thumbnail, moving only while it plays. That mark
  was TrackList's equaliser, so no animation library came in; since
  2026-12-10 it is lucide-animated's audio lines (`AppPlayingIcon`, amended,
  from the owner), added with `pnpm dlx shadcn add`, which brings `motion` for
  this one icon. The same day the **Favourites**, the history and the copies
  on the phone became `TrackList`s too, each marking the **Playing** video, and
  their cards went. Since 2026-12-09 the **Library**'s **Saved Playlists** are a
  `TrackList` too (amended, from the owner), so a list of playlists looks like
  the list of videos inside one: a note on a muted tile where a video has its
  thumbnail, the video count in place of the length, no actions in the row.
  Since 2026-12-10 the list in the **Playing View** has no card either
  (amended, from the owner), so it looks like the list on a **Playlist**'s page.
  Since 2026-12-11 a full-width button for a **Playlist Search** stands between
  the controls and that list, its place held while the details load, and the
  view shows no video description (amended, from the owner).
- audiocn's player plays an `<audio>` it creates itself, but Playing plays
  a `<video>` through shaka-player. `useMediaController` adapts that element to
  audiocn's controller, and the player always takes it from outside.
- As installed, audiocn fails this repo's gates (`exactOptionalPropertyTypes`,
  lint). With the owner's approval it is patched by hand: `audio-player.tsx`
  keeps only the controlled mode, drops the volume control and splits two
  functions fallow finds too complex, and its helpers
  in `src/lib/audio/` and `src/lib/hooks/use-audio-player.ts` keep only what
  the player uses. `audio-player.tsx` and
  `use-audio-player.ts` say where they differ. The lucide-animated
  `audio-lines.tsx` is patched the same way (2026-12-10, from the owner): its
  bars are a mapped list and its drawing a component of its own, so fallow's
  unit size holds; the file says so at its top.
- Base UI is accepted for audiocn's player and `TrackList` only (amended
  2026-12-09, from the owner). Radix stays the default for every other
  component. The player's full view is no longer Base UI's `Drawer` but
  Konsta's Sheet as a native dialog (ADR 0018).
- The **Playing View** uses audiocn's seek bar, times and buttons, but not
  its player card (amended 2026-12-08, from the owner's mockup): a large
  round Cover with a blurred glow of it behind, the title and channel centred
  under it, the seek bar with the elapsed and total time under its ends, then
  back 10 seconds, previous, a large play, next and Shuffle. It has no volume,
  no repeat and no forward skip.

Rejected: rebuilding audiocn's look by hand on Radix (more code we own, and it
drifts from upstream). Rejected for the full view: vaul (unmaintained since
2024, and it unmounts its content on close).

## Consequences

The app ships two primitive libraries, so the bundle grows by what the player
pulls in from Base UI, and by `motion` for the Playing video's mark. Running
`shadcn add @audiocn/audio-player` again overwrites the patches: reapply them,
or the typecheck fails; adding lucide-animated's `audio-lines` again undoes
its patch, and the health gate fails. Replacing the
player later means rewriting its controls, not just restyling them. A new
component beyond audiocn's player and `TrackList` that tempts anyone toward
Base UI is a reason to revisit this ADR, not to follow it.
