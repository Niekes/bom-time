# 0035 — Email sign-in next to passkeys

- Status: superseded: removed on 2026-12-12, as the photo frame no longer signs in. Passkeys are again the only sign-in (ADR 0007).
- Date: 2026-12-12
- Partly supersedes: [0007](0007-passkey-only-auth.md) (passkeys as the only sign-in)

## Context

A photo frame in the living room, an old tablet on Android 6.0.1, is to show
Bom Time signed in as one of the two users. Passkeys need Android 9 or later,
so the tablet cannot hold one. ADR 0007 also left a user who loses every
passkey locked out, with no way back in.

## Decision

- **Email Sign-in** is a second way to sign in, for both users on any device:
  the sign-in page asks for an email and sends a 6-digit code to type in
  (Better Auth's `emailOTP` plugin, its defaults: 5 minutes, 3 attempts).
  Passkeys stay first on the page.
- It only signs in an existing user, never creates one. Sign-up stays as in
  0007: a passkey, behind `SIGNUP_ENABLED`.
- Only addresses on `@niekes.com` are accepted, for Email Sign-in and for
  sign-up. Another domain is refused openly; an unknown `@niekes.com` address
  gets the same "code sent" answer as a known one and no mail.
- Mail goes out over SMTP through the household's own mail server, configured
  in the environment.
- The frame signs in as the member, not the admin, and stays signed in while
  in use: Home asks for the Weather every ten minutes, which renews the session.
- The tablet runs the last Firefox for Android that supports Android 6, added
  to the home screen, as Chromium 106 is the last there and Bom Time needs 111.

## Considered Options

- **A magic link instead of a code**: it opens in whichever browser reads the
  mail (the phone, or Safari instead of the installed app on iPhone), not on
  the device that asked. A code works everywhere.
- **Link and code in one mail**: two plugins for a link nobody on the frame
  can use.
- **Kiwi (Chromium 90) with a lower browser target, or a plain frame page**:
  Tailwind 4 and Next.js 16 need Chrome 111; lowering the target for the whole
  app, or keeping a second page outside it, costs more than another browser.
- **The frame as its own user with Home only**: a third kind of user, and
  limited rights, for a device that only needs to show what a member sees.

## Consequences

- Whoever reads a user's mailbox can sign in as that user: the mailbox is now
  as strong as the passkeys.
- A user's first Email Sign-in proves their address: Better Auth then ends all
  their other sessions, once, and marks the email verified (sign-up never
  verifies it). Passkeys stay; the frame's first sign-in signs the member out
  on her phone, and her passkey signs her back in.
- A user who lost every passkey signs in by email and adds a new one; the
  admin reset from 0007 is no longer needed.
- The frame's Firefox gets no more security updates; it opens Bom Time only.
- The frame shows the member's Language, Theme and Favourites, and what it
  plays counts in her history.
- Losing the tablet means ending the member's sessions on the server by hand;
  there is no screen for it.
