# 0020 — Weather through the app, with each user's own key in plain text

- Status: accepted, partly superseded by [0021](0021-weather-three-times-a-day-kept-on-the-phone.md); since [0029](0029-weather-every-ten-minutes.md) the phone keeps no coordinates either; partly superseded by [0031](0031-one-weather-key-in-the-environment.md) (one key in the environment serves both users)
- Date: 2026-12-07

## Context

Home shows the **Weather** where the phone is now, from OpenWeather. OpenWeather
needs an API key. Each user brings their own (**Weather Key**), so neither
pays for or exhausts the other's quota. The design we started from, a
community shadcn widget, calls OpenWeather from the browser with the key in a
prop. Its registry also turned out to need a login, so it could not be installed.

## Decision

- The browser never sees a Weather Key. It sends rounded coordinates to
  `GET /api/weather`, which reads the signed-in user's key and calls OpenWeather.
  Coordinates are rounded to two decimals (about a kilometre) and are neither
  stored nor logged.
- The key is a nullable column on `user`, in **plain text**. It is written only by
  `PUT /api/profile/weather-key`, after OpenWeather accepts it once, and it is
  never sent back: Profile only learns whether one is saved. It is kept out of
  Better Auth's `additionalFields`, so the session never carries it.
- The card is our own, on Konsta's card (ADR 0014), not the community widget.
- Without a key, Home shows a pointer to Profile and never asks for the location.
  If the location is denied there is no Weather and no fallback place.

## Alternatives

- **Key in the browser** (the widget's way): simplest, but it puts the key in
  every page's memory and in the network log, for nothing.
- **Encrypting the key at rest** with `BETTER_AUTH_SECRET`: the database already
  holds both users' sessions, which are worth more than a free weather key, and
  rotating the secret would then also break the keys. Not worth the code for two
  users.
- **One shared key in the environment**: no Profile field, but the owner pays
  and both users share one quota. They asked for one key each.

## Consequences

- Each Weather costs one request through our server. The server caches an
  answer for 10 minutes per key and place, and the client reuses it as long.
- Anyone with a database dump has the keys. Removing a key on Profile, or
  revoking it at OpenWeather, ends that.
