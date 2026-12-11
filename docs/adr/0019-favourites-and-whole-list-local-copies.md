# 0019 — Favourites, a flat Library, and Local Copies only of whole lists

- Status: accepted; Kept Lists follow YouTube since [ADR 0026](0026-kept-lists-follow-youtube.md); the server builds no file since [ADR 0027](0027-local-copies-from-the-stream-route.md); the heart is only on the Playing View since 2026-12-10 (from the owner), the favourites list has none
- Date: 2026-12-07

## Context

Music had grown subscriptions with a feed, nested folders, single saved videos,
file downloads built on the server and Local Copies of single videos or whole
playlists. The two users use little of it: they want one heart in the player,
their favourites played like a playlist, and whole lists kept on the phone,
with a status that is right.

## Decision

- **Favourites** replace Saved Videos: one heart on the Playing screen and in
  the favourites list. The favourites play like a **Playlist** (Shuffle,
  Autoplay, Up Next, kept as a whole).
- The **Library** is flat: Saved Playlists, Favourites, history and what is on
  the phone. Folders go; what they held moves to the top first, so nothing is
  unsaved.
- No subscriptions and no feed; the existing subscriptions are deleted.
  Channel pages stay.
- No file downloads to save outside the app, and no "open in Safari". The
  server still builds the file (ADR 0009), because Local Copies copy from it.
- New **Local Copies** are sound only, of a whole Playlist or the Favourites,
  never of a single video. Copies already on a phone stay until deleted.
- The keep status counts each video once, counts videos YouTube no longer serves
  as unavailable instead of retrying them forever, survives a reload, runs once
  per list, and skips an unreadable entry instead of hiding all copies.

## Considered options

- **File downloads built on the server (ADR 0009)**: we had them and drop them.
  On iPhone the home-screen app can only hand the link to Safari, and Local
  Copies already cover playing without network. Only the saving goes; the
  build stays as the source of Local Copies.
- **Nested folders (ADR 0016)**: we had them and drop them. With only playlists
  and one favourites list, a flat Library is enough.
- **Keeping single videos locally**: dropped. A Local Copy of a single video
  showed up in a list's status as if the list were busy, and lists are how the
  users listen.

## Consequences

- Two migrations drop folders and subscriptions: first the `folder_id` columns
  (so every saved item is at the top), then the tables. In one step drizzle
  drops the tables before their foreign keys and the migration fails.
- The code keeps the old names for the Favourites (`savedVideos`, the
  `watch_later` table, list id `WL`): a rename buys nothing the users see.
- A copy that failed for lack of network stays half-kept and resumes; one the
  server cannot build is deleted and counted as unavailable until the next
  reload, so a list can show as kept with some videos missing.
