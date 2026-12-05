"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { ROUTES } from "@/const/routes";
import { usePlaying } from "@/features/music/components/playing";

type Props = { videoId: string; list: string | null };

/**
 * A watch page link opened directly (shared, reloaded): plays the video as Playing with the
 * full view open; closing the view goes to the Feed, as the page itself shows nothing.
 */
export const WatchPanel = ({ videoId, list }: Props) => {
  const router = useRouter();
  const { play, open } = usePlaying();
  const opened = useRef(false);
  useEffect(() => {
    play(videoId, list, true);
  }, [play, videoId, list]);
  useEffect(() => {
    if (open) opened.current = true;
    else if (opened.current) router.replace(ROUTES.music);
  }, [open, router]);
  return null;
};
