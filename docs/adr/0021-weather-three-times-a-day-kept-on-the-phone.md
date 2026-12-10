# 0021 — Weather and Forecast read three times a day, kept on the phone

- Status: accepted, partly superseded by [0029](0029-weather-every-ten-minutes.md) (how often, the 25 km rule, the kept coordinates, what shows when no reading can be had)
- Date: 2026-12-07
- Partly supersedes: 0020 (the 10-minute reuse; "nothing about location is stored" now covers the server only)

## Context

Home gained a **Forecast**: today and the next four days. The owner wants each
weather service asked **at most three times a day per user**, far inside every
free tier. Before, Home asked OpenWeather whenever a cached answer was older
than 10 minutes. A strict cap needs a count that survives restarts, and reusing
a reading for hours needs a place to keep it. Any kept reading reveals where
the user was.

## Decision

- **OpenWeather** keeps reading the current **Weather**, with each user's own
  key (ADR 0020). **Open-Meteo** reads the Forecast: its daily endpoint returns
  each day's high, low and WMO weather code directly, needs no key, and the days
  follow the place's own calendar (`timezone=auto`). Both come back in one
  `/api/weather` answer. A Forecast that fails is left out without hiding the Weather.
- The server counts calls in `weather_call`: one row per user and service, with
  the Europe/Berlin day and a count, updated in one upsert, so two requests at
  once cannot both take the last call. The 4th call of a day answers 429.
  Checking a key on Profile counts as one call, and so does a call the service
  fails to answer. The table holds no place and
  no time of day.
- The **phone** keeps the last reading, with the coordinates rounded to two
  decimals, in its own storage. It reads anew only when that reading is six
  hours old or the phone is 25 km away. With no location, it shows a reading
  under six hours old. With no calls left, it shows any reading it has. Signing out deletes it.
- The card leaves out Forecast days already past, since a reading can be
  from an earlier day. When the reading was taken is shown on Profile, not on
  the card.

## Alternatives

- **Keep the reading on the server**: it would work across a user's devices,
  but it stores where the user was, which ADR 0020 ruled out.
- **Open-Meteo for everything**: no key needed at all, but it has no place
  names or descriptions in the user's Language, and the per-user key was
  already agreed.
- **OpenWeather's forecast for the days**: it gives 3-hour steps only, so we
  would compute each day ourselves, and it would spend the same small budget.

## Consequences

- A reading can be up to six hours old, and after the third call of a day,
  older. A second device of the same user has no reading of its own until it
  spends one of the shared calls.
- Open-Meteo is free for non-commercial use, which this private app is.
