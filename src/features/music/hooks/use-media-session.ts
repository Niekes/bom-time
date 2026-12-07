"use client";

import { type RefObject, useEffect } from "react";

type Track = { title: string; artist: string; artwork: string; artworkSizes: string };

/**
 * The video's title and artwork on the lock screen, set apart from the action handlers so
 * those stay registered from one video to the next.
 */
const useMetadata = (
  video: RefObject<HTMLVideoElement | null>,
  { title, artist, artwork, artworkSizes }: Track,
) => {
  useEffect(() => {
    const element = video.current;
    if (!element || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    // iOS drops the metadata when shaka (re)loads the stream, so every start of playback sets it again
    const show = () => {
      session.metadata = new MediaMetadata({
        title,
        artist,
        artwork: [{ src: artwork, sizes: artworkSizes, type: "image/jpeg" }],
      });
    };
    show();
    element.addEventListener("playing", show);
    return () => {
      element.removeEventListener("playing", show);
      session.metadata = null;
    };
  }, [video, title, artist, artwork, artworkSizes]);
};

/**
 * Shows the video on the lock screen and in the system's media controls, with play, pause,
 * previous and next, and seeking along the bar, so Audio-only mode can be run without unlocking
 * the phone. With nothing to go to, previous goes back to the start and next ends the video.
 */
export const useMediaSession = (
  video: RefObject<HTMLVideoElement | null>,
  track: Track,
  onSkip?: (step: 1 | -1) => boolean,
) => {
  useMetadata(video, track);
  useEffect(() => {
    const element = video.current;
    if (!element || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    // Never the 10-second skips: iOS shows them in place of next and previous while they exist
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => void element.play()],
      [
        "pause",
        () => {
          element.pause();
        },
      ],
      ["seekto", (details) => (element.currentTime = details.seekTime ?? element.currentTime)],
      [
        "nexttrack",
        () => {
          // Ends as if played out; the length is unknown (NaN) until the stream is in
          if (!onSkip?.(1) && Number.isFinite(element.duration)) {
            element.currentTime = element.duration;
          }
        },
      ],
      [
        "previoustrack",
        () => {
          if (!onSkip?.(-1)) element.currentTime = 0;
        },
      ],
    ];
    for (const [action, handler] of handlers) session.setActionHandler(action, handler);
    return () => {
      for (const [action] of handlers) session.setActionHandler(action, null);
    };
  }, [video, onSkip]);
};
