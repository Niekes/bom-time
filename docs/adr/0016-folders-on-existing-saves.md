# 0016 — Folders as a tree over the existing saves

- Status: accepted
- Date: 2026-12-07

## Context

Users want **Folders**, nested as deep as they like, holding **Saved
Playlists**, **Saved Videos** and other folders. Saved Playlists
(`saved_playlist`) and Saved Videos (`watch_later`) are already stored, each
with its own snapshot columns.

## Decision

- A new `music_folder` table: id, user, `parent_id` (empty for the top of the
  **Library**), name.
- `saved_playlist` and `watch_later` get a `folder_id` column (empty for the top).
  One column per item makes "each saved item is in exactly one place" hold by
  construction.
- Deleting a folder moves what it held up to its parent, in one transaction on
  the server; the column's `on delete set null` is only the fallback.
- Moving a folder into itself or one of its own sub-folders is refused.
- `watch_later` keeps its table name; the code says **Saved Videos**. The UI
  calls them Songs, at `/music/library/songs`, which lists every Saved Video
  wherever it is filed: the users asked for one list of all their songs.

## Considered options

- **One `library_item` table with a kind column**: rejected. It needs the
  existing saves migrated, and each kind's columns would be optional for the
  others.
- **Items in several folders (a join table)**: rejected. The users asked for
  one place per item, and it makes moving and deleting ambiguous.
- **Renaming `watch_later`**: rejected. The migration generator asks
  interactively, for a name only the code sees.

## Consequences

- A new kind of saved item needs its own `folder_id` column too.
- Listing a folder reads three tables, each by `(user, folder_id)`; indexes
  on those keep it one query each.
