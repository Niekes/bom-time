# 0012 — Offline plays Local Copies through a fallback-only service worker

- Status: accepted
- Date: 2026-12-06
- Supersedes: the "no service worker" part of ADR 0008; closes the deferred
  "Offline mode" of ADR 0011

## Context

Both users keep **Local Copies** on their phones (ADR 0011) to listen on a
flight, but in flight mode the home-screen app does not open: every page
renders on the server and needs a session, and without a service worker iOS
shows its own network error. The bytes are on the phone; nothing can reach
them. ADR 0008 rejected a service worker because a precaching one keeps old
versions alive, which an **Update** must replace.

## Decision

- **Offline** shows one page: this phone's **Local Copies**, played by Bom
  Time. Feed, search, **Library** and profile wait for the network.
- A service worker (`src/features/music/utils/service-worker.ts`, served
  behind sign-in at `/sw`) that is network-first for everything and
  caches only the offline page (`/offline`) and the files it loads, found by
  following the page's HTML through every script it names. It answers only
  when the network fails: any page load with the offline page, whatever the
  address, and a Local Copy's thumbnail. No online page ever comes from its
  cache, so ADR 0008's Update checks stay as they are. Each build registers
  its own worker (`/sw?build=<deployment ID>`), which caches that build's
  page and drops the last one's.
- The offline page sits outside the sign-in guard and reads only the phone's
  storage: a **Local Copy** belongs to the phone, and the phone's lock is
  the boundary.
- The page is cached as rendered for the signed-in user, so in their
  language; a signed-in page caches it anew when that language changes (the
  language cookie is httpOnly, so neither page nor worker can read it).
- Each video is listed once and plays as it does online: the sound copy in
  **Audio-only mode**, otherwise the picture copy (Offline, the sound copy
  when there is no picture copy). **Autoplay** follows the
  list's order and stops at its end; no **Shuffle**. Local Copies can be
  deleted Offline too.
- Saving a **Local Copy** also saves its thumbnail (for the list and **Now
  Playing**) and its **Skip Segments**, with the user's skip choices at that
  moment, and its channel (for **Progress**). Existing copies get all three
  the next time a signed-in page opens online.
- **Progress** that cannot reach the server is kept on the phone (one small
  file per video in the app's storage), stamped with its time. (2026-12-07:
  videos no longer resume from **Progress**; every video starts from the
  beginning.) The next signed-in
  page sends it for that user with its time; the server keeps it only over
  an older one.
- The network dropping while the app is open shows an "Offline" bar linking
  to the offline page; the app never leaves the current page by itself, so a
  playing Local Copy keeps playing. Coming back online from the offline page
  follows the Update rule: back to the app silently when nothing plays,
  else a "Back online" button.

## Considered options

- **Read-only snapshot of feed and library**: rejected. A second cache that
  goes stale, for lists whose videos cannot play Offline.
- **Full offline app**: rejected. Sign-in, feed and every stream need the
  server.
- **Precaching service worker as in brief**: rejected. It brings back the old
  versions ADR 0008 avoids.
- **Not saving Progress Offline**: rejected. Long videos on a flight would
  start over each time.

## Consequences

- A service worker is now part of every deploy; a broken one can keep the
  offline page from updating until the browser refetches the worker.
- Anyone holding the unlocked phone can play its Local Copies.
- Offline Progress belongs to whoever signs in next on that phone.
- The iOS 26 limit on reading over 2 GB from a file-backed Blob (ADR 0011)
  matters more Offline, where streaming is no fallback; test on a phone.
