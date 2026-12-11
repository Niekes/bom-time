# 0027 — Local Copies straight from the stream route

- Status: accepted; playback pulls the same stream whole since [ADR 0028](0028-music-plays-whole-files.md)
- Date: 2026-12-09
- Supersedes: ADR 0009 (files built on the server)
- Amends: ADR 0011 (where a Local Copy's bytes come from), ADR 0019 (the server
  still builds the file), ADR 0024 (Downloads stay with the companion), ADR 0026
  (how "does not fit" is told)

## Context

Keeping a 500-video **Playlist** froze the app for minutes, then took well over
an hour. Before the first copy the phone asked the server for every video's
size at once: 500 requests, each an Invidious lookup through the home
connection, and every other request of the app waited behind them. Each copy
then waited on the server: ffmpeg read the sound through the companion (the
slow path ADR 0024 took playback off), the phone asked every 3 s whether the
file was ready, and only then pulled it in.

New Local Copies are sound only since ADR 0019: one stream, nothing to join.
On an iPhone (2026-12-09), a file laid out like YouTube's sound stream
(fragmented MP4, brand "dash", one index, no trailer) played, showed its
length and seeked from a blob URL, which is how Local Copies play: shaka hands
an `audio/mp4` URL to the media element as it is.

## Decision

- A Local Copy comes from the stream route: the app names the video's
  biggest AAC sound stream (its size, from Invidious, and its address on
  `/api/music/stream/googlevideo/…`), and the phone pulls it from there in
  8 MB Range pieces, as playback pulls its ranges. The phone keeps YouTube's
  file as served.
- A copy resumes where it stopped while the stream's size is the same; another
  size starts it over. A video without an AAC stream is unavailable.
- The server build goes: the route that built and served files, ffmpeg in the
  image and its temp folder. `GET /api/music/download/[id]` only names the
  stream.
- An unfinished picture copy can no longer be finished and is deleted like an
  unavailable one. Finished picture copies stay and play.
- Whether a list fits is told from its videos' lengths (AAC at about
  128 kbit/s, with a margin), with no request to the server. Each copy still
  checks its real size, and a full phone still stops the rest.
- The phone still copies one video at a time.

## Considered options

- **A job queue on the server (pg-boss)**: rejected. The queue already runs on
  the phone, one copy at a time, and the part that must run there (writing
  into its storage while the app is open) cannot move. It would add a
  dependency, a worker, and server state about phones, which ADR 0011 keeps
  none of.
- **Keep the build, read through the stream route and wait instead of
  polling**: the fallback had the iPhone test failed. Faster than before, but
  it keeps ffmpeg, the temp folder and a build per video.
- **Play the raw file through shaka (Media Source)**: not needed; the media
  element plays it as it is.
- **Ask the server for the sizes a few at a time**: no freeze, but still one
  Invidious lookup per video before the first copy.

## Consequences

- Each copy asks Invidious for the video's streams, then reads YouTube through
  the home exit, as playing the video does. The home connection's upload sets
  the pace of a big list.
- A copy no longer has an ETag to resume against: a stream re-encoded to
  exactly the same size would resume onto other bytes. Accepted.
- A stream's address expires after hours; every transfer asks for a fresh
  one, so a copy resumed the next day goes on.
- The fit estimate is off for a video with another sound rate; a copy that
  does not fit still stops the rest, as before.
