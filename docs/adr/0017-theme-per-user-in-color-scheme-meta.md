# 0017 — Theme per user, rendered into the color-scheme meta

- Status: accepted
- Date: 2026-12-07

Each user picks a **Theme** (System, Light, Dark) on their profile. It is stored
on the user like their Language (ADR 0005), so it follows them to every device,
and mirrored in a `theme` cookie by `PUT /api/profile/theme` and the proxy. The
root layout renders it into `<meta name="color-scheme">` (`light dark` for
System, else `light` or `dark`) on the server, so the first paint is already
right without an inline script.

`globals.css` keys everything off that meta: `:root` maps it to the
`color-scheme` property, every colour token is `light-dark(light, dark)`, and
the `dark` variant for Konsta and shadcn matches "the meta says dark, or the
system is dark and the meta does not say light".

## Considered Options

- **Dark follows the system only** (ADR 0014 as first written): no way to pin a
  scheme. Dropped when users asked for a switch.
- **localStorage plus an inline script**: per device only, and a script in the
  head just to avoid a flash. The cookie gives the server the answer instead.
- **A `data-theme` or `.dark` class on `<html>`**: the meta also themes the
  browser's own UI (scrollbars, form controls) before CSS loads, and needs
  no second copy of the dark tokens.
