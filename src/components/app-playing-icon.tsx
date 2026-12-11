"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

import { AudioLinesIcon, type AudioLinesIconHandle } from "@/components/ui/audio-lines";

/**
 * The mark of what plays (ADR 0010): lucide-animated's audio lines, moving while the sound plays
 * and still while it is paused, or always still when the phone asks for less motion. Hidden from
 * screen readers: the row it marks says it is current.
 */
export const AppPlayingIcon = ({ playing }: { playing: boolean }) => {
  const icon = useRef<AudioLinesIconHandle>(null);
  const reduced = useReducedMotion();
  const moving = playing && !reduced;
  useEffect(() => {
    if (moving) icon.current?.startAnimation();
    else icon.current?.stopAnimation();
  }, [moving]);
  // White and larger: it sits on the darkened cover, where the row's own colours barely show
  return (
    <AudioLinesIcon
      ref={icon}
      size={28}
      className="text-white"
      aria-hidden="true"
      data-moving={moving}
    />
  );
};
