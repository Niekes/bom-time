# 0033 — Recipe Pictures from Immich, through the app, with the household's keys

- Status: accepted
- Date: 2026-12-11

## Context

A **Recipe Picture** is a photo in the household's Immich. The **Photo of the
Day** already reaches that Immich from the server, over its Tailscale Funnel
address, with both users' keys ([0030](0030-photo-of-the-day-from-both-users-immich-favourites.md)).

## Decision

- A **Recipe** stores the Immich asset id of its picture, nothing more.
- The app serves the picture behind the login: its server fetches Immich's
  thumbnail (for lists) or preview (for the recipe), never the original, with
  the same `IMMICH_URL` and `IMMICH_API_KEYS` as the Photo of the Day. A key
  sees only its user's library, so the keys are tried in turn and the first
  picture wins.
- Only the asset ids stored on a recipe are fetched: the route takes a
  recipe's slug, never an asset id.
- The browser never talks to Immich and never sees a key. The picture's
  address carries the asset id after the slug, so the browser keeps it
  privately for a year: another picture gets another address. The route
  ignores that id and still fetches only the one stored on the recipe. A
  picture edited in Immich keeps its id, so phones may show the old one until
  their cache lets it go. Without Immich, with no key that gets it, or
  without an id, the recipe shows a placeholder instead of failing.

## Considered Options

- **Through the `home-exit` Tailscale sidecar with its own key**: how this
  started, while Immich was only in the tailnet; dropped once the Photo of the
  Day put Immich on Funnel, as a second way in and a third key were no longer needed.
- **Copy the picture into the app once**: no runtime dependency on Immich, but
  a second copy to keep in step, and no way to pick a picture from Immich once
  recipes are edited in the app.
- **The phone loads it from Immich directly**, through a share link: puts
  Immich's address in every page.
