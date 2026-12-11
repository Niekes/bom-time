# 0031 — One weather key for both users, in the environment

- Status: accepted
- Date: 2026-12-11
- Partly supersedes: [0020](0020-weather-through-the-app-with-each-users-key.md) (each user's own key, entered on Profile and kept on `user`)
- Changes: [0029](0029-weather-every-ten-minutes.md) (a refused key no longer skips the reading kept for six hours)

## Context

ADR 0020 gave each user their own OpenWeather key, entered on Profile, so that
neither paid for nor used up the other's quota. It turned down one shared key in
the environment because the users had asked for one key each. Since
[0029](0029-weather-every-ten-minutes.md) the app reads the Weather at most every
ten minutes, and at most 150 times a day per user. OpenWeather's free
current-weather API allows 60 calls a minute and 1,000,000 a month per key, so
one key covers both users many times over.

## Decision

- One OpenWeather key serves both users: `WEATHER_API_KEY` in the server's
  environment, like the Immich keys ([0030](0030-photo-of-the-day-from-both-users-immich-favourites.md)).
  The browser still never sees it.
- With it, Home shows the Weather as before. Without it, Home has no Weather
  Tile and never asks for the location.
- The `openweather_api_key` column on `user` goes, and with it the keys kept
  there in plain text. Profile's Weather section keeps only when the Weather
  was last read, and shows only while there is a key and a reading on the phone.
- A refused key is the owner's to fix, not the user's, so it counts like any
  other failure: the last reading still shows while under six hours old, then
  the Tile says the Weather is not available, with no pointer to Profile. The
  server log names the status.
- The daily count per user and service and the ten minutes (0029) stay.

## Alternatives

- **Each user's key, with the environment's as a fallback**: a Profile field
  nobody needs, and two ways to the same reading.
- **Keeping the column for later**: plain-text keys in every database dump, for
  a need nobody has.

## Consequences

- Both users share one quota. A fault that keeps calling is still stopped by the
  daily count, at 150 calls per user.
- A refused or revoked key stops the Weather for both until the owner replaces
  it in the environment.
- Whoever can read the server's environment has the key.
