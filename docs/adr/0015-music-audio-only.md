# 0015 — Music plays sound only

- Status: accepted; plays from a whole file without shaka since [ADR 0028](0028-music-plays-whole-files.md)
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
- The watch page becomes the **Playing** screen: audiocn's player card with
  the thumbnail as a small square cover, title, **Channel** and controls, then
  **Up Next**. The `<video>` stays on the page off screen, since the sound plays
  through it.
- The picture code that something still uses stays for the video section:
  picture **Downloads**, the server's picture streams and the storage of
  picture Local Copies. The player's picture switching and the button that
  keeps a picture Local Copy are deleted, since nothing calls them and the
  dead-code gate refuses unused code; git history holds them.

## Considered options

- **Keep the switch, default to sound**: rejected. It keeps every picture path
  live on every screen for a case the users skip.
- **Delete the picture code now**: rejected. The video section would rebuild
  it.

## Consequences

- Sound-only copies are a fraction of the size, so more fits on the phone.
- The video section rebuilds the picture switching in the player, starting
  from the version in git history.
