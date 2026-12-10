# 0028 — Music plays whole files, not streams

- Status: accepted
- Date: 2026-12-10
- Supersedes: the shaka parts of ADR 0015, and plan F2 in
  `docs/perf/streaming-baseline.md` (Pre-load through `player.preload()`)
- Changes: ADR 0006 (the stream route no longer serves manifests or captions),
  ADR 0010 (Playing's `<video>` plays a file, not shaka), ADR 0024 (playback
  takes whole files, not a manifest), ADR 0027 (playback pulls the stream a
  Local Copy keeps)

## Context

Streaming broke off often: on the iPhone a song stopped after about 10 s (the
first DASH segment), in the foreground too, with no error (#96: position 10.0,
buffered 0–10). The recovery from #99 only acts on a segment that failed, not on
one shaka never asked for, so it could not catch it. **Local Copies** never
did this: since ADR 0027 they pull the video's AAC stream whole, in 8 MB Range
pieces, and the media element plays the file as it is. The users want Spotify's
feel: every song plays to its end, and the next one starts at once.

## Decision

- Every video plays from its whole sound, the AAC stream a Local Copy keeps
  (ADR 0027): tapped ones too, long ones too. The media element plays it from
  a blob URL; no Media Source, no shaka.
- The file lives only in the page's memory: the **Playing** video's and the
  first **Up Next** video's (the **Pre-load**), no more. Nothing is written to
  the phone, so nothing can be left behind: no expiry, no clean-up on start.
  Downloaded bytes do not expire, unlike YouTube's stream addresses.
- The Pre-load starts as soon as the Playing video is in, and is dropped when
  its video leaves Up Next. "Previous" loads afresh. A **Local Copy** still
  comes first; **Offline** is unchanged.
- A load that breaks off goes on where it stopped; after 30 s without a byte
  the video fails ("Wiedergabe fehlgeschlagen"), and a list stops there. A
  failed Pre-load only means the video loads as before once it plays.
- Gone: `shaka-player`, the player warm-up, the segment recovery (#99), the
  manifest and caption routes, and captions (sound only, nobody sees them).
  The video section brings shaka back from git history, as ADR 0015 did with
  the picture code.

## Considered options

- **Keep streaming, load only the Pre-load whole**: rejected. The tapped
  video keeps the stall; two paths instead of one.
- **Pre-load on the phone's storage, kept 5 minutes, orphans removed on
  start**: rejected. Memory cannot leave orphans and needs no rule.
- **Long videos stream natively from the stream address**: deferred. Taken
  if a one-hour mix waits much more than 10 s on prod.
- **Write the playing file as its Local Copy when its list is kept**:
  rejected. It ties two paths together to save one ~4 MB transfer.

## Consequences

- **Start Time** of a first tap includes the whole file (about 1 MB a minute
  of sound), so long videos wait longer; **Autoplay** waits for no network.
  New targets in `docs/perf/streaming-baseline.md`.
- Seeking within a video is instant, and a dropped network mid-song no longer
  stops it.
- Skipping often costs up to one file of data per skip.
- Copying a **Kept List** and playing share the home upload; playing gets no
  priority until that shows.
- Apple's player reads twice the length from the header of YouTube's sound
  streams, which are fragmented MP4, and plays silence for the second half
  (#121; on macOS 213 s → 426 s, 360 s → 719 s). Under shaka the length came
  from the manifest. Before a file plays, the app clears the three lengths in it (`mvhd`,
  `tkhd`, `mdhd`), and the player adds up the fragments instead. This applies
  to a Local Copy as well, at play time, so no copy is made again.
