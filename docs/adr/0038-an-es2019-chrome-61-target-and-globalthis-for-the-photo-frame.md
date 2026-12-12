# 0038 — A Chrome 61 target and a globalThis polyfill, so the photo frame runs the JS

- Status: accepted
- Date: 2026-12-12

## Context

[ADR 0037](0037-a-chrome-90-build-target-for-the-photo-frame.md) set the target to Chrome 90,
the version in the frame's user agent. Checked on the frame itself (adb and the DevTools
protocol), the engine is older than that:

- `?.` and `??` throw "Unexpected token" (Chrome 80), and `globalThis` is undefined (Chrome 71).
  Every chunk failed to load, React never hydrated, and no button worked, not even sign-in.
- `margin-inline-start` is unknown (Chrome 69): `mx-auto` left the sign-in page stuck to the left.

So the engine is older than Chrome 69, whatever its user agent says.

Turbopack (Next 16's production build) honours `browserslist` for JS too, for `node_modules`
included: with `chrome >= 61` no chunk holds syntax newer than ES2019. It leaves `globalThis`
alone, as it is not syntax, and Turbopack's own chunk wrapper reads it before anything else runs.

## Decision

- `browserslist` in `package.json` says `chrome >= 61`. SWC lowers the JS, and Lightning CSS
  lowers logical properties to `left`/`right` and the rest, for the frame.
- The root layout puts one inline script in `<head>`: `window.globalThis||(window.globalThis=window)`.
- Lightning CSS keeps a logical shorthand with `var()` (`px-4`, `my-2`, `inset-x-4`), so
  `scripts/postcss-legacy-fallbacks.mjs` adds its physical sides behind `@supports not`, the
  same way it adds the other fallbacks. The app is left to right only (`de`, `pt-BR`).
- Check after a build: every file in `.next/static/chunks` parses as ES2019 (acorn,
  `ecmaVersion: 2019`).

## Consequences

- Modern browsers run the same app: the polyfill does nothing where `globalThis` exists, the
  fallbacks are behind `@supports`, and lowered JS behaves the same. The JS grows by about 6%
  before compression.
- Next puts its async chunk tags ahead of the layout's `<head>` content, so the polyfill comes
  after them in the HTML. It still runs first: the parser reaches it in the same pass, long
  before a chunk is fetched. It does run before Next's inline bootstrap script, which reads
  `globalThis` at once.
- Runtime APIs newer than the engine are not polyfilled here, beyond what Next ships in its
  own polyfills. A missing one shows up on the frame as a named error and is fixed then.
- Flex `gap` (Chrome 84) and `aspect-ratio` (Chrome 88) cannot be lowered. Spacing and picture
  shapes differ on the frame; the layout still works.

## Considered Options

- **Webpack with SWC `jsc.target: es2019`, or a Babel pass**: not needed, as Turbopack already
  lowers to the target, and it would mean a second bundler for production.
- **core-js for `globalThis`**: a new dependency for one line.
- **`<Script strategy="beforeInteractive">`**: in the App Router Next queues it for its own
  runtime, which needs `globalThis` first.
