# 0022 — Covers from iTunes and MusicBrainz, looked up on the server

- Status: superseded by ADR 0025
- Date: 2026-12-07

## Context

The **Playing View**, the **Mini Bar** and **Now Playing** showed the video's
thumbnail, a 16:9 frame that is often a title card. The owner wants the
record's artwork instead, the **Cover**. **Music** plays any video, not only
songs, so a Cover needs to know which song a video plays, and a wrong Cover is
worse than the thumbnail. ADR 0006 promises that the browser loads no image
from a third party.

## Decision

- A video gets a Cover only when Invidious's `musicTracks` holds **exactly one**
  track (YouTube's own artist, song and album). No title parsing; mixes and
  everything else keep the thumbnail.
- The **server** looks it up: iTunes Search first (artist, song, album), then
  MusicBrainz with the Cover Art Archive. A result counts only when artist and
  song match after normalising (case, accents, "feat.", bracketed parts).
  Images are 600 px (`600x600bb`, `front-500`).
- The image comes through the app, like thumbnails (ADR 0006), so Apple and
  MusicBrainz see the server, never the phone. It is answered with
  `Cache-Control: private, max-age=31536000, immutable`.
- One stored answer per video, shared by both users: the Cover's address, or
  "none found", which is asked again after 30 days.
- Lookup happens on a video's first play and when a **Local Copy** is kept;
  the thumbnail shows until the Cover is there. A Local Copy keeps its Cover in
  the same cache as its thumbnails, so it shows **Offline**; it asks again each
  time the copies are completed until the Cover is kept.
- Lists (search, Playlists, Favourites, history, Home) keep thumbnails.
- The Cover fills the box the view gives it (a square in the Playing View,
  16:9 in the Mini Bar, ADR 0010); until one arrives, or when there is none,
  the thumbnail fills the same box, cropped to its centre, so nothing jumps.
- A source that errors or takes over 3 seconds stores nothing: the thumbnail
  shows and the next play asks again. Only a clean miss is "none found".
- MusicBrainz gets the User-Agent `BomTime/1.0` with no contact, so it does not
  learn who runs the app; add one only if MusicBrainz starts blocking us.
- Users cannot correct a wrong Cover; the stored answer is deleted by hand.

## Considered Options

- **Last.fm and Spotify as further fallbacks**: Last.fm needs a key, Spotify
  app credentials and OAuth; both add a secret and code for few extra hits.
- **Cover Art Archive first**: it needs a MusicBrainz search first, limited to
  one request a second; iTunes is one call and matches commercial tracks better.
- **Splitting titles like "Artist – Song (Official Video)"**: too many wrong
  Covers.
- **Storing image files on the server**: only helps if a source deletes a
  picture; not worth a storage folder and its cleanup for two users.
