# 0013 — iOS navigation: a tab bar, a back button and one glass style

- Status: accepted; the Feed is gone ([ADR 0019](0019-favourites-and-whole-list-local-copies.md)): its tab is now Start, with what was played last and the Favourites (since 2026-12-10 only the **Weather**, see GLOSSARY: Home); its parts now come from Konsta UI (ADR 0014); the Search tab is gone too: the **YouTube Search** is the last of the Library's chips (since 2026-12-11; the Search of [ADR 0034](0034-the-search-scores-in-the-client-with-lucid-search.md) came and went)
- Date: 2026-12-07

## Context

Bom Time lives as a home-screen app on two iPhones. A row of tabs at the top
of Music (Feed, Search, Library) and a Start page that only greeted the user
made it feel like a website, and the top row competed with the status bar:
`265862a` made the status bar opaque so scrolled content would not show
through it.

## Decision

- **No menu at the top.** The four main pages (Feed, Search, Library and
  Profile) sit in a tab bar at the bottom, on every screen size. Start is gone:
  `/` and `/dashboard` open the Feed.
- At the top a main page shows only its large title. Chips such as the
  Library's sections look like filters: each one is still its own page, but
  switching chips replaces the history entry, so the chips are main pages too.
  A last chip, "YouTube", opens the **YouTube Search**, which shows the chips
  too, above its search box, and has no ‹ either (amended 2026-12-11, from the
  owner). The chips and the search box stay at the top on glass.
- **Every subpage has a ‹ at the top left**, in a glass bar with its title
  (`AppPage` with `back`). It goes back to where the user came from, or to a
  fixed main page when there is nothing to go back to (opened from the home
  screen or a link). The full view of **Playing** is a sheet and closes
  downwards instead.
- **One glass style**, `AppGlass`, under the status bar strip, the bars, the
  chips row, the search box and the mini bar. A change there changes them all.
  Flat by default; the mini bar floats `raised`, with the tab bar's highlight
  and edge shadow. It turns opaque for users who reduce transparency. The
  highlight lights up only on a touch, not under a mouse (amended 2026-12-09,
  from the owner: the app is used on the phone).
- **One top gap**, `--k-safe-area-top`, set only in `globals.css`: the safe
  area plus 1.5rem, at least 16px. The navbar, the sheet, the status-bar
  strip, a main page's title and the pinned rows all measure from it.
- The status bar is translucent again (`black-translucent`): the page runs
  under it instead of stopping at an opaque bar. On a main page it runs
  behind a strip of glass; on a subpage behind the navbar, whose Konsta blur
  already reaches up under the status bar. A strip there too stacked a
  second, hard-edged blur over the navbar's soft one, right above the title.
  Konsta's own blur there is only 2px, so `AppNavbar` gives its background
  the glass's blur, faded out at the bottom like Konsta's, with no hard edge.
- The mini bar floats above the tab bar with a gap the page shows through,
  as in Apple Music.

## Considered Options

- **An opaque status bar** (`265862a`): dropped, because glass that stops
  under a solid bar breaks the iOS look, and the glass strip keeps scrolled
  content readable behind the clock.
- **Keeping Start, Music and Profile at the bottom with Music's tabs as
  chips**: rejected. Start had nothing on it, and chips for top-level sections
  are the menu we wanted to get rid of.
- **Slide animations and swiping back from the edge**: left out for now. The
  installed app on iOS has no edge swipe anyway, and an animation can come
  later without changing this structure.
