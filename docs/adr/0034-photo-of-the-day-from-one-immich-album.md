# 0034 — Photo of the Day from one Immich album

- Status: accepted
- Date: 2026-12-11
- Partly supersedes: [0030](0030-photo-of-the-day-from-both-users-immich-favourites.md) (both users' favourites as the source)

## Context

ADR 0030 drew the **Photo of the Day** from both users' Immich favourites. The
owner now wants it drawn from one album they choose instead, so what can show
up is decided in one place rather than by whatever either user marks as a
favourite.

## Decision

- The **Photo Album** is one Immich album, named by its id in the environment
  (`IMMICH_ALBUM_ID`, next to `IMMICH_URL`). Without it, Home has no Photo of
  the Day, as without the URL or the keys.
- Favourites no longer count. Every image in the album does, whoever added it,
  archived ones included; nothing trashed, nothing locked away.
- Both keys stay. Each lists the album through `search/metadata` with an
  `albumIds` filter, which needs no permission beyond `asset.read`: Immich only
  checks that the key's user owns the album or has it shared. A key that cannot
  see the album lists nothing; a photo both keys see stays with the first.
- The rest of 0030 holds: the pick by rank for the Lisbon date, the picture
  through the app's own route (now only for a photo in the Photo Album), and
  the list and caption kept in the server's memory.

## Alternatives

- **Favourites and the album together**: two sources to explain, and the album
  would not decide what shows.
- **The album id in the code**: a deploy for every change of album, and the id
  in the repository.
- **`GET /api/albums/{id}`**: since Immich 3 it returns no assets, and it needs
  `album.read` on the keys.

## Consequences

- The album decides alone what can be the Photo of the Day; an empty album, or
  one neither key can see, leaves Home's Tile with its notice.
- Each user no longer shows up in proportion to their favourites.
- Removing a photo from the album takes it out from the next visit on.
