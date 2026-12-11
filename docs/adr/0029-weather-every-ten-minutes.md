# 0029 — Weather read every ten minutes, three a day was never the limit

- Status: accepted, changed by [0030](0030-photo-of-the-day-from-both-users-immich-favourites.md) (the call count's day is Lisbon's) and [0031](0031-one-weather-key-in-the-environment.md) (a refused key no longer skips the kept reading)
- Date: 2026-12-10
- Partly supersedes: [0021](0021-weather-three-times-a-day-kept-on-the-phone.md) (its three a day, six hours, 25 km and kept coordinates; Open-Meteo for the Forecast, the count in `weather_call` and the reading kept on the phone stay)
- Changes: [0020](0020-weather-through-the-app-with-each-users-key.md) (the phone keeps no coordinates again)

## Context

ADR 0021 read the **Weather** and **Forecast** at most three times a day per
user, so a reading was often hours old. The owner wants it about as fresh as the
services allow. The free tiers are far wider than three: OpenWeather's Current
Weather allows 60 calls a minute and 1,000,000 a month per key (about 33,000 a
day; past that it refuses with 429 and bills nothing), and Open-Meteo 10,000 a
day per server address, shared by both users.

## Decision

- The phone reads anew whenever **Home** is shown, or the app comes back, and
  its last reading is **ten minutes** old. There is no timer while Home stays
  open. Weather and Forecast are still read together.
- A reading under ten minutes old is shown without asking for the location.
  Its age counts from the phone's own clock, so a phone whose clock runs fast
  does not find each new reading stale at once and read again.
  The 25 km rule is gone, and with it the coordinates the phone kept: it keeps
  the reading only, so ADR 0020's "neither stored nor logged" holds for the
  phone again.
- When no new reading can be had (no location, a service that does not answer,
  no calls left), the last one shows while it is under **six hours** old. A
  missing or refused Weather Key shows its pointer to Profile instead, so it
  is not hidden behind an old reading (until [0031](0031-one-weather-key-in-the-environment.md)
  made the key the owner's: a refused one now counts like any other failure).
- `weather_call` stays, at **150** calls per user, service and Europe/Lisbon
  day (Europe/Berlin until [0030](0030-photo-of-the-day-from-both-users-immich-favourites.md)
  gave the app one day, Lisbon's): one every ten minutes all day is 144. It no longer rations; it stops a
  fault that keeps calling before OpenWeather blocks the key or Open-Meteo the
  server.

## Alternatives

- **Drop the count**: less code, but a loop would get the key blocked within a
  minute, and Open-Meteo's block would hit both users.
- **Use the whole quota** (one call a minute or more): the readings would not
  change that often, and every call costs the phone a location fix.
- **Show any saved reading when none can be read**, however old: after a trip
  Home would show another place's weather from days ago as if it were now.

## Consequences

- About 6 calls an hour per user while Home is in use, still well under 1 % of
  either free tier.
- A reading kept from before this change still carries its coordinates until
  the next one replaces it.
