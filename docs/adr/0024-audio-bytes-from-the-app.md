# 0024 — Audio bytes from the app, not the companion

- Status: accepted; Local Copies come through the stream route too since [ADR 0027](0027-local-copies-from-the-stream-route.md); playback takes whole files, not a manifest, since [ADR 0028](0028-music-plays-whole-files.md)
- Date: 2026-12-08
- Changes: ADR 0006 (which server part fetches the stream bytes)

## Context

**Start Time** misses its targets (docs/perf/streaming-baseline.md): about
4.7 s for a first play and 2.5 s for a repeat. Most of it is the companion's
`/videoplayback`: for every byte range it opens two new connections in a row
(a `HEAD` for the size, then a `POST`), without keep-alive, on purpose since
its PR #410. A range costs 0.8–1.4 s to its first byte; the same range fetched
straight from YouTube through `home-exit` costs about 0.4 s on a new
connection. The player needs two ranges in a row before the first sound, and
seeking pays them again.

## Decision

- The app asks Invidious for the manifest without `local=true`, so it lists
  googlevideo addresses, and rewrites each to its own stream route.
- That route forwards a range only to a `*.googlevideo.com` host, through
  `undici`'s `ProxyAgent` on one kept-alive connection, with the browser's
  `Range` passed through.
- The proxy address is `YOUTUBE_PROXY`. Production sets it from the companion's
  `COMPANION_PROXY`, so the two cannot differ: a stream is signed for the IP
  that fetched it. Empty means direct.
- The browser still talks only to the app, and Invidious and the companion
  stay unreachable from outside (ADR 0006). Metadata, manifests, captions and
  Downloads (ADR 0009) stay with Invidious and the companion.
- One exception (#100): when Invidious calls a video unavailable, the server
  asks YouTube's public oEmbed, directly and not through `YOUTUBE_PROXY`,
  whether YouTube still has it. Invidious says the same for a removed video and
  one YouTube refuses for a while.

## Considered options

- **Keep the companion**: rejected. Its per-range cost is in its code, not in
  a setting.
- **Global `NODE_USE_ENV_PROXY`**: rejected. Every outside call (iTunes,
  MusicBrainz, SponsorBlock, Weather) would leave through the home connection
  and fail with it.
- **A paid proxy or a faster home uplink**: rejected. The home exit costs about
  0.2 s per new connection, measured.

## Consequences

- One new dependency, `undici`.
- The route checks the host itself, so it can never become an open proxy.
- If googlevideo closes kept connections (the companion's reason for #410),
  the app reconnects and loses part of the gain; the bench shows it.
