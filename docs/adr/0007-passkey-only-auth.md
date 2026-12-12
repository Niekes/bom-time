# 0007 — Passkey-only auth, sign-up behind a switch

- Status: accepted, partly superseded by [0035](0035-email-sign-in-next-to-passkeys.md) (passkeys as the only sign-in)
- Date: 2026-12-05

## Context

Bom Time has two users and no email delivery. Seeded accounts with
passwords meant secrets in `.env` and a password form to rate-limit. Both
users have devices with synced passkeys (iCloud Keychain, Google Password
Manager).

## Decision

- Passkeys are the only sign-in method: email and password is turned off and
  the seed script is gone. Users are created by sign-up.
- Sign-up creates the user from name, email (never verified) and a first
  passkey, and only while `SIGNUP_ENABLED=true`. The server rejects sign-up
  otherwise, the switch is off when unset. Open it, both sign up, close it.
- The first user to sign up becomes admin; everyone after is a member.
- Sign-up is its own page, `/sign-up`, linked from sign-in and reachable
  (otherwise 404) only while the switch is on. A new user starts in the
  language the page was shown in.
- Sign-in is one button with no email field, so passkeys must be
  discoverable (stored on the device or in a password manager).
- Signed-in users add and delete passkeys on the profile page, but cannot
  delete their last one. Delete goes through `/api/profile/passkeys/[id]`,
  which counts and deletes under a row lock; Better Auth's own delete
  endpoint is disabled because it cannot do that atomically.
- Passkeys must verify the user (PIN or biometric): they are the only factor.

## Consequences

- A user who loses every passkey is locked out. There is no recovery flow
  yet; an admin reset is the planned fix if it ever happens.
- Whoever signs up first while the switch is open is admin, so the owner
  opens it only while about to sign up. Two sign-ups finishing in the same
  instant could both become admin; accepted at two users.
- Accounts from the old password seed cannot sign in and block their email
  from sign-up: delete them (or reset the database) before opening sign-up.
- Passkey-first registration (`requireSession: false`) also drops Better
  Auth's fresh-session check for adding a passkey while signed in, so a
  stolen session cookie could add a passkey. Accepted for now; re-check the
  session age before registration if that risk grows.
- Apple's passkeys report no authenticator, so they are listed as "Passkey";
  Google Password Manager, 1Password and others show their name.
