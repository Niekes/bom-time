# 0034 — The Search scores in the client with lucid-search

- Status: superseded on 2026-12-11: the owner removed the **Search**, with lucid-search; the **YouTube Search** is reached from the Library's chips ([ADR 0013](0013-ios-navigation-on-glass.md))
- Date: 2026-12-11

## Context

The owner wants one **Search** over everything a user has in Bom Time: the
**Songs** and **Saved Playlists** of their **Library**, the **Recipes** and
the Language and Theme settings. Hits show by an icon what they are.
Alinha, the owner's other app, filters and ranks its searches in Postgres
(pg_trgm) and uses lucid-search, the owner's own library, only to mark the
matches. Here the whole set is small (two users, their Library, a few dozen
Recipes) and the Library is on the phone already, Offline too.

## Decision

- The client ranks with lucid-search: `findRanges` (accents and case ignored,
  up to two typos; words under three letters only at a word start), `score` to
  sort, `toSegments` to mark. Title and Channel both count. At most 10 hits
  (amended 2026-12-11, from the owner; 20 before).
- It reads what the app already loads (the Library's queries) plus the Recipe
  titles from `GET /api/recipes`; there is no search endpoint and no index.
- YouTube is not searched here: the last row hands the words to a
  **YouTube Search**, hidden Offline.
- A glass button at the top right of every signed-in page opens it in a sheet;
  the Search tab leaves the tab bar, and no page puts its own button there.

## Consequences

- The Search works Offline on what the phone has cached.
- Every open loads the whole Library and Recipe list to the phone; fine at this size, not at
  thousands of entries.
- The **YouTube Search** page stays, reached from the Search's last row and the
  **Playlist Search**, but no longer from the tab bar.

## Considered Options

- **Postgres pg_trgm, as in Alinha**: ranks at any size, but needs a search
  route over three features and a network round trip per keystroke, and finds
  nothing Offline.
- **cmdk (shadcn `command`)**: a ready command palette with its own scoring,
  but a second ranking next to the one Alinha marks with, and a desktop
  pattern on a phone-first app.
