# Start Time: baseline and fix plan

**Start Time** (GLOSSARY) is the wait from a video becoming **Playing** until its sound
is heard. Targets, p50 over 10 videos: 3 s for a first play (cold), 1.5 s for a repeat
(warm), 1 s for **Autoplay** to the next video.

## Since ADR 0028: whole files

Streaming broke off after the first segment (#96), so every video now plays from its whole
sound in memory ([ADR 0028](../adr/0028-music-plays-whole-files.md)); shaka, the manifest and
F2's `player.preload()` are gone, and the sections below are history. A first play now waits
for the whole file, about 1 MB a minute of sound. New targets, p50 on prod:

- **Autoplay**: no network wait between the end of one video and the next one's sound (the
  **Pre-load** holds its whole file).
- First tap on a 4-minute song (cold): ≤ 4 s. A repeat (warm): ≤ 2 s.
- A one-hour mix: measured once; if it waits much more than 10 s, long videos play natively
  from the stream address instead (ADR 0028, deferred option).

`bench-start-time.mjs` now times `appSound` (the sound the app names) and `appWhole` (the
whole file through the stream route, in 8 MB pieces as the player pulls it, with every
piece's status); for the mix run it with a query like `"1 hour mix" 3`. A browser waterfall
shows the Autoplay gap.

## Baseline (prod, 2026-12-08)

Measured inside the app container with `scripts/bench-start-time.mjs` (10 fresh videos for
"samba", then the same 10 again); how to run it is at the top of the script. In Dokploy's
container terminal, paste the file through `cat > /tmp/bench.mjs <<'EOF'` instead of `docker cp`.
Times in ms, p50 (max).

| Hop                                                           | Cold        | Warm        |
| ------------------------------------------------------------- | ----------- | ----------- |
| Invidious video details (`api/v1/videos`)                     | 2330 (4120) | 15 (922)    |
| SponsorBlock                                                  | 94 (3154)   | 39 (94)     |
| App `api/music/playing`                                       | 1999 (3914) | 28 (31)     |
| Manifest, Invidious / through the app                         | 28 / 45     | 22 / 42     |
| 256 KB audio range, companion (first byte)                    | 2066 (2465) | 1404 (2195) |
| Same range through the app (first byte)                       | 1639 (1823) | 844 (1869)  |
| Same range straight from YouTube via `home-exit` (first byte) | 1076 (1170) | 382 (1143)  |

A new connection to Google takes 260 ms direct and 460 ms through `home-exit`, so the
home exit node costs about 0.2 s per new connection: not the bottleneck.

After F1 (prod, 2026-12-08, same bench): the 256 KB range through the app now comes from
YouTube on a kept-alive connection: **585 (1058)** cold, **98 (709)** warm, first byte. Warm
Start Time is about 0.3–0.5 s; cold stays near 3.2 s, of which ~2 s is Invidious fetching the
video's details the first time (`api/v1/videos`), not the stream.

## Where the time goes

Before the first sound, the browser waits for these in a row:

1. The saved **Progress**, then the **Local Copy** lookup (`music-player.tsx`, before `player.load`).
2. A `HEAD` on the manifest: shaka cannot tell the type from the URL, so it asks.
   On a cold video this is where Invidious spends its ~2.3 s fetching the video from YouTube.
3. The manifest `GET`.
4. The index range of the audio file (one companion request).
5. The init range and the first media segment (two companion requests, in parallel).

Steps 4 and 5 each cost a companion request of ~0.8–1.4 s. The companion
(`src/routes/videoPlaybackProxy.ts`, image 2026.11.27) opens **two new connections in
a row for every range**: a `HEAD` for the size, then a `POST` for the bytes, each with a
new proxy client and no keep-alive (on purpose since its PR #410: googlevideo closes a
connection after the `POST`). It caches nothing for audio bytes.

Estimate: cold ≈ 2.3 + 1.2 + 1.2 ≈ 4.7 s, warm ≈ 2.5 s, Autoplay same as warm.
Every target is missed, and seeking pays steps 4–5 again.

## Fix plan

Shipped in the order F3 → F1 → F2, one PR each, with `bench-start-time.mjs` before and after.
F3's PR also moves the bench into `scripts/bench-start-time.mjs`, with how to run it.

### F1 — Audio bytes from the app, not the companion (~1.5–2 s on every start and seek)

The app route fetches the audio ranges from googlevideo itself, through `home-exit`
(the streams are signed for that IP), on one kept-alive connection. Per range: one
request on a warm connection instead of two new ones.

- The manifest is requested from Invidious without `local=true`; the app rewrites each
  googlevideo `BaseURL` to its own stream route, and that route only forwards to
  `*.googlevideo.com` hosts (no open proxy).
- The proxy is `undici`'s `ProxyAgent`, used only for googlevideo. Its address is a
  new `YOUTUBE_PROXY` env, which production sets from `COMPANION_PROXY` (empty: direct),
  since a stream is signed for the IP that fetched it. No fallback to the companion.
- The browser still talks only to the app (ADR 0006 holds); the change is which
  server-side part fetches the bytes: [ADR 0024](../adr/0024-audio-bytes-from-the-app.md).
- Downloads stay on the companion (ADR 0009).
- Risk: googlevideo closing connections (the reason behind companion #410) only
  costs a reconnect, which the bench will show.

Expected: range first byte ~0.2–0.4 s. Cold ≈ 3 s, warm ≈ 0.8 s.

### F2 — Pre-load the next video (Autoplay ≈ instant)

Once the playing video is loaded to its end, shaka's `player.preload()` loads the first
**Up Next** video from its start (manifest, index, init, first segment): the **Pre-load**.
Autoplay and "next" then `load()` it. Skipped when the next video has a **Local Copy** or
the phone is **Offline**. One video ahead only, dropped when **Up Next** changes or after an
hour (YouTube's stream addresses expire); one that failed loads the stream as before. No speed
check: waiting for the playing video to load to its end already keeps the two apart.
The same change loads the playing video 2 minutes ahead (shaka's `bufferingGoal`, was 10 s).

Measured in the browser, not by `bench-start-time.mjs`, which only times server hops: a
waterfall on prod of Autoplay to a pre-loaded video should show no stream request between
the `ended` of one video and the first sound of the next.

### F3 — Remove waits before `player.load` (~0.1–0.3 s)

- Pass `application/dash+xml` to `load()` so shaka skips the `HEAD`.
- Look up the saved Progress and the Local Copy in parallel, not one after the other.

### Not doing

- A paid proxy or a faster home uplink: it saves ~0.2 s per new connection (measured).
- Browser straight to YouTube: ADR 0006.
- Caching audio on the server: Local Copies cover that (ADR 0011).
- SponsorBlock: its 3 s timeout delays only the title and Skip Segments, never the sound.
- Hiding Invidious's ~2.3 s on a first play (e.g. starting on touch-down): decided after
  F1, with its numbers.

## Done when

`bench-start-time.mjs` and a browser waterfall on prod show p50 Start Time at or under the targets
above, and seeking resumes in under 1 s.
