# 0009 — Files built on the server

- Status: accepted; saving the file outside the app dropped by [ADR 0019](0019-favourites-and-whole-list-local-copies.md): the built file now only feeds Local Copies (ADR 0011)
- Date: 2026-12-05

## Context

Users want to save a video as a file on their phone (a **Download**, up to
5 GB each). Above 360p YouTube serves picture and sound as separate streams,
so a file with both must be joined. Both users are on iPhone, mostly in the
home-screen app. There, a download link opens an "Open in…" screen with no way
back, and the app must be force-quit (WebKit bug 290847, open since iOS 16).
Safari tabs and Android save large files fine; Chrome resumes a dropped
download only with a strong `ETag` and Range support.

## Decision

- The server joins the streams with `ffmpeg -c copy` (no re-encoding) into a
  file in the temp folder, then serves that file with `Content-Length`,
  Range, If-Range and a strong `ETag`. The browser never talks to YouTube or
  Invidious (ADR 0006).
- Only H.264 + AAC (`.mp4`, `.m4a`, up to 1080p), so the file plays on every
  phone; the sharpest picture that fits under 5 GB with the sound.
- Building and saving are two taps: build on the server, then save. Built
  files stay a day, then go.
- In the iPhone home-screen app the button opens the share sheet with the
  watch page's link instead (lint bans `navigator.clipboard`; the sheet has
  "Copy"); in Safari the same page downloads normally. Safari has its own
  sign-in, so the link is the page (which signs in), not the file.

Rejected: joining while streaming (no size, no progress bar, no resume on a
phone that loses signal); sharing the file through the share sheet into Photos
(the whole file must sit in the page's memory, which fails far below 5 GB).

## Consequences

The app image carries ffmpeg. The server's temp folder holds up to 5 GB per
built file for a day. Every byte goes through the server and, while YouTube
blocks the datacenter IP, the home exit node. A build in progress is lost on
restart; the user taps again.
