# 0005 — Language per user, no URL prefix

- Status: accepted
- Date: 2026-12-05

## Context

Bom Time is used by two people who read different languages, German and
Brazilian Portuguese, often on the same links. A locale prefix in the URL
(`/de/…`, `/pt/…`) would make a shared link open in the sender's language.
Translations must not drift: a missing Portuguese text or a mistyped key
should fail the build, not show a raw key.

## Decision

- next-intl without routing: the locale is per user, stored in the database
  (`user.locale`), and mirrored into the `NEXT_LOCALE` cookie by the locale
  route and by `src/proxy.ts`, so a render reads the cookie and needs no
  extra query. Before sign-in, `Accept-Language` decides (German or
  Portuguese, else German).
- Messages are TypeScript, not JSON: `de.ts` is the source and `pt.ts` is
  typed as its `Messages`, so a missing or extra key fails `tsc`. The keys of
  `t("…")` are typed through next-intl's `AppConfig`.
- A lint rule bans hard-coded letters in JSX, so new UI text cannot skip
  the messages.
- Only UI text is translated. User content is shown as written.

## Consequences

Every page renders dynamically (it reads a cookie). Adding a language means a
new messages file typed as `Messages`, an entry in `LOCALES` and in
`negotiateLocale`.
