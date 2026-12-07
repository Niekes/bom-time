# 0008 — Updates without a service worker

- Status: accepted; its "no service worker" part superseded by [ADR 0012](0012-offline-plays-local-copies.md)
- Date: 2026-12-05

## Context

Bom Time is installed on the phone's home screen, where it stays open in
memory for days. After a deploy the open app keeps running the old version,
and its next navigation can ask for files the new build no longer has. Our
sibling app brief solves this with a service worker that precaches the whole
app for offline use and applies an **Update** only when that interrupts no one
(brief, ADR 0006). Bom Time differs: it renders on the server, and sign-in,
the feed and every video need the network, so offline there is nothing
useful to show.

## Decision

- Bom Time stays online-only: no service worker, nothing precached. Offline,
  the browser's normal network error shows.
- Each build gets Next's deployment ID: `pnpm build` sets
  `NEXT_DEPLOYMENT_ID` to `<short commit>-<build time>`, once, so every build
  worker sees the same value and the standalone server keeps it. The commit
  says which code a **Build** is; the time tells two builds of it apart. The
  Profile page shows the Build of the page, the server and the service worker
  side by side (amended 2026-12-07). Next then reloads instead of
  navigating when the page's build differs from the server's. The root layout
  reads the ID on the server and hands it to the page, so no client code reads
  the environment.
- The page asks the server which build it runs, without a session (the
  answer reveals nothing), and compares it with its own: when it loads, when
  it becomes visible, when the network comes back, and every hour. Only in
  production builds; in development every change reloads anyway. The check
  is `/api/version`, public by design.
- A waiting **Update** reloads the page silently when that interrupts no one:
  no video plays, and the app is hidden, or has had no input since it loaded,
  or none for a minute (taps, keys and wheel scrolling count). A playing video
  always counts as busy, even hidden: picture-in-picture hides the page.
- Otherwise one bar for the whole app, at the bottom of every page (sign-in
  included), offers a button ("Aktualisieren" / "Atualizar") that reloads at
  once.

## Considered options

- **Service worker as in brief**: rejected. It exists there for offline use,
  which Bom Time cannot offer; without it there is no second cache that can
  hold an old version.
- **Take over at once**: rejected. A reload in the middle of a video stops it.
- **Always ask with a button**: rejected. Most Updates can be applied without
  anyone noticing; a button for each one trains people to ignore it.
- **brief's idle rule unchanged**: rejected. Watching a video means no input
  for minutes, so it would reload mid-video.

## Consequences

- Clicking the button during a video restarts it from the start.
  (2026-12-07: every video now starts from the beginning anyway.)
- A half-filled form (sign-up, profile) is lost by a silent reload after a
  minute without input; accepted, the forms are a name and an email.
- Redeploying the same commit is a new build, so it counts as an Update: one
  extra reload, harmless.
- No offline mode. Adding one later means a service worker and revisiting
  this ADR.
