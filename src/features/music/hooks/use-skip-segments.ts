"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

import type { SkipSegment } from "@/features/music/types/skip";
import { skipTarget } from "@/features/music/utils/skip";

const NOTICE_MS = 6000;

type Skipped = { segment: SkipSegment; jumpBack: () => void };

/**
 * Skips the video's Skip Segments while it plays. Returns the segment just skipped (for the
 * notice) with jumpBack, which replays it and lets it play for the rest of the visit, and
 * hold, which keeps the notice up while the user is on it.
 */
export const useSkipSegments = (
  video: RefObject<HTMLVideoElement | null>,
  segments: SkipSegment[],
) => {
  const [skipped, setSkipped] = useState<Skipped | null>(null);
  const [held, setHeld] = useState(false);
  const kept = useRef(new Set<string>());

  useEffect(() => {
    const element = video.current;
    if (!element || segments.length === 0) return;
    const check = () => {
      // duration is NaN until the metadata loads
      const target = skipTarget(
        element.currentTime,
        segments,
        kept.current,
        element.duration || Infinity,
      );
      if (!target) return;
      const { segment } = target;
      element.currentTime = target.to;
      setSkipped({
        segment,
        jumpBack: () => {
          kept.current.add(segment.id);
          element.currentTime = segment.start;
          setSkipped(null);
          // The focused button goes away without a blur event
          setHeld(false);
        },
      });
    };
    element.addEventListener("timeupdate", check);
    element.addEventListener("seeked", check);
    return () => {
      element.removeEventListener("timeupdate", check);
      element.removeEventListener("seeked", check);
    };
  }, [video, segments]);

  useEffect(() => {
    if (!skipped || held) return;
    const timer = setTimeout(() => {
      setSkipped(null);
    }, NOTICE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [skipped, held]);

  return { skipped, hold: setHeld };
};
