# 0018 — Playing in Konsta's Sheet, as a native dialog, without swipe

- Status: accepted
- Date: 2026-12-07

The full Playing view opens in Konsta's iOS Sheet, behind `AppSheet`, rendered
as a `<dialog>` and opened with `showModal()`. The browser then traps focus,
makes the page inert, closes it on Escape or the back gesture and returns focus
to the mini bar, so none of that is our code. It fills the screen (amended
2026-12-08, from the owner's mockup), so it has no backdrop to tap: a sticky
Konsta top Toolbar holds a chevron-down on glass at the left that closes it,
the view's name in the middle and the heart on glass at the right. The content
scrolls under that bar.

It cannot be swiped down: Konsta's Sheet has no gesture, and we chose its look
over keeping one. While closed it stays rendered below the screen and `inert`,
so the `<video>` inside plays on behind the mini bar (a locked phone plays on
only in that same element). Lint bans base-ui's drawer and dialogs, so every
overlay goes through `AppSheet`, or `AppConfirm` (Konsta's Dialog) for a question
before an action; both open a native modal `<dialog>` through `useModalDialog`.

Every overlay stays rendered while closed, a block and `inert` (amended
2026-12-12, from the owner: the alert and the action sheet appeared and
vanished at once). A closed `<dialog>` is `display: none`, so Konsta's fade
and slide had no state to start from. `useModalDialog` keeps the dialog modal
until Konsta's transition has taken it out, so it stays in the top layer the
whole time; only Escape and the back gesture, which the browser handles
itself, close it at once. The alert and the action sheet dim through the
dialog's own `::backdrop`, which fades in and out. Konsta's backdrop is off: it
sits outside the top layer, so it cannot dim the Playing sheet, and a blurred
or moved ancestor (the heart in the sheet's header) boxes it in. An overlay
that Konsta hides with `translate` alone (the action sheet) is `invisible` too
once closed: the photo frame's Chromium 90 has no `translate`
([ADR 0036](0036-cascade-layers-flattened-for-the-chromium-90-photo-frame.md)).

## Considered Options

- **base-ui's Drawer** (what Playing used): swipe to close, but not the iOS
  look, and its own focus trap and inert handling.
- **Konsta's Sheet with our own swipe and focus trap**: more own code than the
  swipe is worth.
