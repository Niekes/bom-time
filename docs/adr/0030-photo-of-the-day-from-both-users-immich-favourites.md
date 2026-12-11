# 0030 — Photo of the Day from both users' Immich favourites, with both keys on the server

- Status: accepted
- Date: 2026-12-11
- Changes: [0029](0029-weather-every-ten-minutes.md) (the call count's day is Lisbon's, not Berlin's)

## Context

**Home** gets a **Photo of the Day**: one **Favourite Photo** a day, the same for
both users, drawn from both users' favourites in their Immich (v3.4). An Immich
API key belongs to the user who creates it and sees that user's photos, their
partners' and shared albums; no admin can make one for someone else.

## Decision

- The server holds **both** users' Immich keys and the Immich URL in its
  environment, not in the profile like the Weather Key (ADR 0020; since ADR
  0031 it is in the environment too). The photo belongs to the household, and
  every pick needs both keys, whoever is looking.
  Each key gets only `asset.read` and `asset.view`.
- The server lists each key's favourite photos (images on the timeline, not
  trashed), merges them and takes the one that ranks highest for the Lisbon date.
  No table: the same date gives the same photo to both users and across deploys,
  and it changes during the day only when it stops being a favourite (or, with a
  chance of one in the number of favourites, when a new one outranks it).
- The app's day is Lisbon's, where both users live: the Photo of the Day changes
  at midnight there, and so does the weather's call count (ADR 0029).
- Home does not wait for Immich: it hands the search for today's photo to the
  Tile as it runs, and the Tile shows its placeholder until it ends.
- The browser never sees a key or the Immich URL. The picture comes through the
  app's own route, to signed-in users only, and only for a Favourite Photo. Its
  address names the photo, so a phone that kept it never shows it under another
  photo's caption.
- When Immich stops answering later in the day, the server still names the day's
  photo it last found, so a phone that kept its picture goes on showing it.
- Immich is reached over its public Tailscale Funnel address; the keys are what
  protects it.

## Alternatives

- **A key per user in the profile**, like the Weather Key: a column, a migration
  and a profile section, and each user's key would serve the other's Home anyway.
- **One key and Immich's partner sharing**: its search does include a partner's
  favourites in the code, but its docs say partner sharing does not share
  favourites and the API hides the flag from anyone but the owner. An update
  could drop it without notice.
- **Storing each day's pick in a table**: fixed even when favourites change, but
  a table and a migration for what ranking by date already gives.
- **Reaching Immich through the `home-exit` Tailscale sidecar**: not needed
  while Immich is on Funnel.

## Consequences

- Whoever can read the server's environment can view both users' photos.
  Revoking a key in Immich ends that.
- Whoever has more favourites shows up more often.
- A refused key or an Immich that answers in a new shape only leaves that user's
  favourites out; the server log says so.
