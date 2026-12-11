# 0011 — Local Copies in the app's own storage, online only

- Status: accepted; only whole lists and sound only since [ADR 0019](0019-favourites-and-whole-list-local-copies.md), and the Download it sat next to is gone; copies follow their Kept List since [ADR 0026](0026-kept-lists-follow-youtube.md); copied from the stream route, not a file built on the server, since [ADR 0027](0027-local-copies-from-the-stream-route.md)
- Date: 2026-12-06

## Context

Both users want videos on the phone from inside the home-screen app. A
**Download** (ADR 0009) can't be saved there: a download in the standalone
app strands it on an "Open in…" screen (WebKit bug 290847, still open in
iOS 27; Apple tracks it outside WebKit, so no header or attribute avoids it).
The share sheet with a file reads the whole file into memory and rejects
4 GiB or more; iOS has no save-file picker and no web API into Photos.
Safari 26 added `createWritable()` for the origin private file system (OPFS),
and a site may use up to 60% of the disk.

## Decision

- A **Local Copy** sits next to the **Download**, not in its place: kept in
  the app's OPFS on one phone, played by Bom Time itself. Nothing on the
  server records it; each phone has its own.
- Same source as a Download: one tap builds the file on the server
  (ADR 0009) and the app then pulls it in with Range requests into OPFS,
  one progress for both. Picture and sound, or sound only. A Web Worker
  writes each 8 MB piece in place (`createSyncAccessHandle`):
  `createWritable` would copy the whole file for every piece.
- Online only, still no service worker (ADR 0008): the point is playing
  without streaming (no buffering, no mobile data), not playing without a
  network. The transfer runs while the app is open and resumes from where it
  stopped, on any signed-in page; a server file gone after its day is built
  again.
- Before a transfer the app checks the free space and refuses if the file
  doesn't fit. On the first Local Copy it asks for persistent storage.
- The player picks a Local Copy on its own wherever a video plays: the
  picture copy, or in **Audio-only mode** the sound copy, else the picture
  copy's sound. A missing one (evicted by iOS) streams as usual and shows as
  gone in the list.
- A Library section lists Local Copies with their size, the space used and free,
  and deletes each one. Nothing is deleted on its own.

## Considered options

- **yt-dlp**: rejected. It replaces how the server fetches a video, not how
  the file reaches the phone, which is where the app gets stuck.
- **Service worker serving the download**: rejected. The response ends on
  the same stranding screen.
- **OPFS, then the share sheet into Files or Photos**: rejected as the main
  path. The whole file goes through memory; only small files survive.
- **iOS Shortcut that saves the file**: rejected. It needs a sign-in-free,
  time-limited link and a setup on each phone, and its handling of
  multi-GB files is unknown.
- **Offline mode (playing with no network)**: deferred. It needs a service
  worker that serves the app shell and sign-in state offline, and reopens
  ADR 0008. Local Copies are its first half.

## Consequences

- A Local Copy is invisible to Photos and Files and goes when the app is
  removed from the home screen; iOS may evict it under storage pressure.
- Locking the phone pauses a transfer; large ones need the app open.
- On iOS 26 reading more than 2 GB from a file-backed Blob in one go is cut
  short (fixed in Safari 27.3). Whether that also hits playing a Local Copy
  over 2 GB has to be tested on a phone first.
