# 0027 — Recipe Pictures from Immich, through the app and the tailnet

- Status: accepted
- Date: 2026-12-11

## Context

A **Recipe Picture** is a photo in the household's Immich. Immich runs on the
home server and is reachable only inside the tailnet; Bom Time runs on another
server, which is already in the tailnet through the `home-exit` Tailscale
sidecar (ADR 0006).

## Decision

- A **Recipe** stores the Immich asset id of its picture, nothing more.
- The app serves the picture behind the login: its server fetches Immich's
  thumbnail (for lists) or preview (for the recipe), never the original,
  through the `home-exit` HTTP proxy, with one read-only Immich API key in the
  server environment. The browser caches it privately, for long: an asset
  does not change.
- The browser never talks to Immich and never sees the key. Without the key,
  with the home server down, or with an unknown id, the recipe shows a
  placeholder instead of failing.
- One key for the whole app, unlike the **Weather Key** (ADR 0020): both users
  look at the same household library.

## Considered Options

- **Copy the picture into the app once**, by a script run inside the tailnet:
  no runtime dependency on the home server, but a second copy to keep in step,
  and no way to pick a picture from Immich once recipes are edited in the app.
- **The phone loads it from Immich directly**, through a share link: works only
  on devices with Tailscale on, and puts Immich's address in every page.
