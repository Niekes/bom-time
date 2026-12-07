# 0015 — Music plays sound only

- Status: accepted
- Date: 2026-12-07
- Changes: ADR 0011 and 0012 (new Local Copies are sound only)

## Context

Both users listen to **Music** far more than they watch it, and want it to feel
like a streaming music app: a home screen of what they played, **Folders**,
and one tap to keep a whole **Playlist** on the phone. A picture player, the
**Audio-only mode** switch and picture **Local Copies** add choices to every
screen for something the users rarely need. A separate video section is
planned for later.

## Decision

- **Music** is always in **Audio-only mode**. The player never shows a picture, and the
  switch goes.
- New **Local Copies** are sound only. Existing picture copies stay and play
  their sound.
- The watch page becomes the **Playing** screen: thumbnail as cover, title,
  **Channel**, controls and **Up Next**.
- The picture code (picture player, picture **Downloads** and picture Local
  Copies) stays in the codebase for the video section instead of being
  deleted.

## Considered options

- **Keep the switch, default to sound**: rejected. It keeps every picture path
  live on every screen for a case the users skip.
- **Delete the picture code now**: rejected. The video section would rebuild
  it.

## Consequences

- Sound-only copies are a fraction of the size, so more fits on the phone.
- Picture code is unused until the video section; the dead-code gate may
  report it and needs its finding fixed, not silenced, when that happens.
