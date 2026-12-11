# 0006 — Invidious behind the app's stream proxy

- Status: accepted
- Date: 2026-12-05
- Changed by: ADR 0024 (the app, not the companion, fetches the stream bytes),
  ADR 0028 (no more manifests or captions through the route)

## Context

Music plays YouTube videos without YouTube's player, so without its ads. A
self-hosted Invidious (with its required companion) fetches metadata and video
from YouTube. Only signed-in users may use it, and the spec (#2) requires that
Invidious is not reachable from outside. Above 360p, YouTube serves separate
audio and video tracks (DASH), so the browser fetches many byte ranges per
video.

## Decision

- Invidious, its companion and its database run only on the internal Docker
  network. Only the Next.js app has a domain.
- The browser never talks to Invidious or YouTube. Every request for a manifest,
  video bytes or captions goes to one authenticated app route that forwards it
  and streams the answer back, passing `Range` through. Video bytes now come
  from YouTube's video servers through that route, not through Invidious
  (ADR 0024).
- Captions come through the same route from the companion's caption endpoint;
  Invidious's own one got YouTube's bot-check page instead of WebVTT.
- Thumbnails come through it too (`vi/<id>/mqdefault.jpg`, and channel avatars
  under `ggpht/`, which Invidious serves for YouTube's image host), so search
  results load no image from Google.
- SponsorBlock is called from the server too, with the hash-prefix endpoint, so
  neither the browser nor SponsorBlock learns which video is watched.

Rejected: a second public route to Invidious behind Dokploy forward-auth. It
spares Node the bandwidth but exposes Invidious and adds auth outside the app.

## Consequences

All video bandwidth flows through the Node process, fine for two users. Stream
URLs are bound to the server's outbound IP, so Invidious, the companion and the
app must share one host. If YouTube blocks the server's IP, the companion's
`PROXY` setting is the escape hatch (the app's stream requests use it too,
ADR 0024); the app only shows a clear error.
The escape hatch in use is a home Tailscale exit node (`home-exit` in
`docker-compose.prod.yml`, README "When YouTube blocks the server"): YouTube
blocked the first server's datacenter IP; home IPs are rarely blocked.
