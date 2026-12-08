# 0025 — Covers are YouTube thumbnails

- Status: accepted
- Date: 2026-12-08
- Supersedes: ADR 0022

## Context

ADR 0022 looked up a record's artwork on iTunes and MusicBrainz for videos that
play exactly one song, stored the answer per video and kept it with each
**Local Copy**. It only ever helped those one-song videos, and it cost a
database table, two outside services, a route and the code that kept the
artwork for **Offline**.

## Decision

- The **Cover** is the video's YouTube thumbnail, cropped to the box the view
  gives it (a square in the **Playing View**, 16:9 in the **Mini Bar**). Now
  Playing shows the larger thumbnail.
- Nothing is looked up anywhere else, and nothing about covers is stored: the
  `cover` table is dropped.
- Artwork already cached on a phone with a Local Copy stays there unread; it is
  a few images and not worth cleanup code.

## Considered Options

- **Keep ADR 0022**: square artwork for some songs, for a table, two outside
  services and about 300 lines.
- **YouTube Music's square album art**: Invidious does not expose it, so it
  would be another lookup.
- **`maxresdefault` thumbnails for a sharper crop**: not every video has one,
  so it needs a fallback; not worth it yet.
