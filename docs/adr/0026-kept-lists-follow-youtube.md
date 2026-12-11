# 0026 — Kept Lists follow YouTube

- Status: accepted; whether a list fits is told from its lengths since [ADR 0027](0027-local-copies-from-the-stream-route.md); every list ends at once since #118
- Date: 2026-12-08
- Amends: ADR 0011 ("Nothing is deleted on its own") and ADR 0019 (Local
  Copies of whole lists, kept once)

## Context

Keeping a **Playlist** or the **Favourites** on the phone (ADR 0019) copies
the videos the list holds at that tap and nothing after. A new **Favourite**
is not on the phone until the user taps keep again, and a video that left the
list keeps its copy for good. The phone remembers copies one video at a time,
not which lists it keeps, so it cannot catch up by itself.

## Decision

- The phone remembers its **Kept Lists**: a Playlist or the Favourites it
  keeps, on that phone only, nothing on the server.
- A Kept List follows the list as it is now: a video that joins it is copied,
  one that leaves it is deleted unless another Kept List still holds it.
- The phone checks every Kept List when the app opens or comes back to the
  front with a network, the moments unfinished transfers resume today. Marking
  or unmarking a Favourite in the app acts at once.
- A check deletes first, then copies, so the space freed counts. When the new
  videos do not fit, it copies none and the list shows "no space", as the
  keep button does today.
- Only a successful read changes copies: a list the phone cannot read (gone,
  private, server error) keeps them as they are until the next check. A video
  still in the list that YouTube no longer serves keeps the copy it has.
- The **Playing** video's copy is not deleted while it plays; the next check
  takes it. Deleting everything from the phone (#118) takes it at once: the
  user was asked first.
- Checks are silent: no toast. The list's own page shows its status and why it
  stopped short.
- Kept Favourites are the Favourites of the **User** who kept them, checked
  only while that User is signed in on the phone.
- A list already fully on the phone becomes a Kept List when it is next
  opened, so lists kept before this change need no tap.
- A Kept List ends when the user stops keeping it on its page, or un-saves the
  **Saved Playlist** on that phone. Its copies go, except those another Kept
  List holds. Copies held by a Kept List cannot be deleted one by one.
- Deleting everything from the phone (#118) ends every Kept List on it, the
  other User's kept Favourites too, and deletes every copy at once.

## Considered options

- **Check a list only when its page is opened**: rejected. Cheaper, but the
  point is to find new Favourites on the phone before a flight without
  visiting every list.
- **Allow deleting a single copy of a Kept List**: rejected. The next check
  copies it again; remembering it as left out adds state nobody asked for.
- **Guess the kept lists from the copies on the phone**: rejected. Copies do
  not say which list they came from, and one video sits in several lists.
- **Leave a Kept List kept after its Saved Playlist is un-saved**: rejected.
  Nothing in the Library would lead back to it, so it could never be stopped.

## Consequences

- Copies can now go without a tap. The safeguards against wiping a list by
  accident: only a successful read deletes, and only the Kept List's own
  copies that no other Kept List holds.
- Each check reads every Kept List from YouTube through the server, once per
  app open or return to the front.
- **Offline**, Autoplay still plays all Local Copies by title, not a Kept List
  in its order; that is a separate change.
