# 0037 — A Chrome 90 build target for the photo frame, not fixes per class

- Status: accepted, target lowered to Chrome 61 by [ADR 0038](0038-an-es2019-chrome-61-target-and-globalthis-for-the-photo-frame.md)
- Date: 2026-12-12

## Context

[ADR 0036](0036-cascade-layers-flattened-for-the-chromium-90-photo-frame.md) made the styles
reach the photo frame (Kiwi on Android 6, Chromium 90). Its list of gaps stayed open: the
`translate`/`scale`/`rotate` properties (Chrome 104), `dvh` (Chrome 108) and `:has()` (Chrome
105). With them the sign-in page was not centred: the body's `min-h-dvh` had no height and the
page's `justify-content: safe center` (Chrome 115) was dropped.

Fixing class by class does not last: every new utility can bring the next gap. The frame needs
a floor that the build knows about, so that what can be lowered is lowered without anyone
remembering to.

Next 16 builds CSS with Lightning CSS and JS with SWC, both from `browserslist`. Lightning CSS
already lowers colours, nesting, range media queries and logical properties. It does not lower
the individual transform properties, viewport units or `safe` alignment, for any target. With
Next's default target (Chrome 111) it also deletes a `vh` line written before a `dvh` line, as
redundant.

## Decision

- `browserslist` in `package.json` is the one switch: `chrome >= 90` (the frame) next to Next's
  defaults for Edge, Firefox and Safari. Lightning CSS and SWC lower everything they can for it,
  for CSS and JS written later too, and keep fallbacks Chrome 90 needs.
- `scripts/postcss-legacy-fallbacks.mjs` runs last in `postcss.config.mjs` and adds what Lightning
  CSS cannot, for any rule, never for one class:
  - `translate`, `rotate`, `scale` and `transform` become `--legacy-*` custom properties (not
    inherited, `@property`) that one `transform` composes in CSS's own order, so two classes on
    one element add up, as Tailwind 3 did. Keyframes get a copy with one `transform` per frame.
    All of it sits in `@supports not (translate: 0)`: browsers that know `translate` never see it.
  - A `vh`/`vw` line before every `dvh`/`svh`/`lvh` line.
  - A plain `center`/`end` for every `safe`/`unsafe` alignment, in the same `@supports not`
    (a line before it would be merged away by Lightning CSS).
- A new gap on the frame is fixed here, by the target or in this plugin, not in a component.

## Consequences

- On modern browsers nothing changes: they skip the `@supports not` blocks, the `vh` lines are
  overwritten by the next line, and the `--legacy-*` properties are never set.
- The CSS grows by about 17 KB before compression (220 KB to 236 KB).
- What no build step can lower, and the frame does without:
  - `:has()`: the **Theme** (`dark:` variant, `color-scheme`) is ignored, and the frame follows
    `prefers-color-scheme` or shows light. The other uses are comfort only: focus outlines, icon
    padding, Konsta's range thumb. Layout, colours and buttons do not depend on it.
  - `@container`: one query, layout comfort only.
  - Alpha colours such as `bg-primary/15` show Tailwind's opaque fallback colour (ADR 0036).
- A rule written as `rotate: x 45deg` (an axis) gets no fallback; Tailwind writes none.

## Considered Options

- **Fix each class on the frame** (`transform` beside `-translate-x-1/2` and so on): the next
  utility brings the next gap, and nothing tells anyone.
- **Only the `browserslist` target**: it keeps fallbacks and lowers what Lightning CSS knows, but
  Lightning CSS lowers neither individual transforms nor `dvh` nor `safe`; the sign-in page
  stays off centre.
- **`postcss-preset-env`**: no plugin for the individual transform properties, `dvh` or `safe`,
  and it repeats what Lightning CSS already does.
- **Tailwind 3**: it composes `transform` itself, but would mean going back a major version for
  the whole app.
