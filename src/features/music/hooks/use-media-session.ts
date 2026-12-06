"use client";

import { type RefObject, useEffect } from "react";

const SEEK_STEP = 10;

type Track = { title: string; artist: string; artwork: string };

/**
 * The video's title and artwork on the lock screen, set apart from the action handlers so
 * those stay registered from one video to the next.
 */
const useMetadata = (
  video: RefObject<HTMLVideoElement | null>,
  { title, artist, artwork }: Track,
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
        artwork: [{ src: artwork, sizes: "480x360", type: "image/jpeg" }],
      });
    };
    show();
    element.addEventListener("playing", show);
    return () => {
      element.removeEventListener("playing", show);
      session.metadata = null;
    };
  }, [video, title, artist, artwork]);
};

/**
 * Shows the video on the lock screen and in the system's media controls, with play, pause
 * and seeking, so Audio-only mode can be run without unlocking the phone. Playing from a list
 * swaps the 10-second skips for next and previous; previous on the first video goes back to its start.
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
    // The system's skip buttons; -1 goes back
    const seek = (direction: number) => (details: MediaSessionActionDetails) => {
      const step = direction * (details.seekOffset ?? SEEK_STEP);
      element.currentTime = Math.max(0, element.currentTime + step);
    };
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => void element.play()],
      [
        "pause",
        () => {
          element.pause();
        },
      ],
      ["seekto", (details) => (element.currentTime = details.seekTime ?? element.currentTime)],
    ];
    // iOS shows ±10s buttons instead of next/previous while seek handlers exist, so a list gets only the track buttons
    if (!onSkip) handlers.push(["seekbackward", seek(-1)], ["seekforward", seek(1)]);
    else {
      handlers.push(
        ["nexttrack", () => onSkip(1)],
        [
          "previoustrack",
          () => {
            if (!onSkip(-1)) element.currentTime = 0;
          },
        ],
      );
    }
    for (const [action, handler] of handlers) session.setActionHandler(action, handler);
    return () => {
      for (const [action] of handlers) session.setActionHandler(action, null);
    };
  }, [video, onSkip]);
};
