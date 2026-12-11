"use client";

import { useEventListener, useUnmount } from "ahooks";
import { type RefObject, useRef } from "react";

import { keepProgress } from "@/features/music/api/kept-progress";
import type { ProgressInput } from "@/features/music/api/progress-input";
import { putProgress } from "@/features/music/api/saved-progress";

/** A saved position in a video, in seconds. */
type Saved = { position: number; duration: number };

const SAVE_EVERY = 15;

type Snapshot = Pick<ProgressInput, "title" | "author" | "authorId">;

/**
 * Saves the user's Progress in the video: every 15 seconds of playback, on pause, and when
 * they leave (another page, a closed tab). A lost save only costs a few seconds; one that cannot
 * reach the server is kept on the phone until the network is back.
 */
export const useSaveProgress = (
  video: RefObject<HTMLVideoElement | null>,
  videoId: string,
  /** null while the video's details load: nothing is saved without its title */
  snapshot: Snapshot | null,
) => {
  const last = useRef<Saved | null>(null);
  const savedAt = useRef(0);

  const save = () => {
    if (!last.current || !snapshot) return;
    savedAt.current = last.current.position;
    const body = { ...last.current, ...snapshot };
    // Offline it stays on the phone until the network is back (ADR 0012)
    void putProgress(videoId, body).then((result) =>
      result === "later" ? keepProgress(videoId, body) : undefined,
    );
  };

  useEventListener(
    "timeupdate",
    () => {
      const element = video.current;
      // duration is NaN until the metadata loads
      if (!element || !(element.duration > 0)) return;
      last.current = { position: element.currentTime, duration: element.duration };
      if (Math.abs(element.currentTime - savedAt.current) >= SAVE_EVERY) save();
    },
    { target: video },
  );
  useEventListener("pause", save, { target: video });
  useEventListener("pagehide", save);
  useUnmount(save);
};
