"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useSetWatchLater, useWatchLater } from "@/features/music/api/use-watch-later";
import type { WatchLaterEntry } from "@/features/music/types/watch-later";

/** Saves the video to Watch Later, or takes it off when it is already there. */
export const WatchLaterButton = ({ video }: { video: WatchLaterEntry }) => {
  const t = useTranslations();
  const list = useWatchLater();
  const setSaved = useSetWatchLater();
  const saved = list.data?.some((entry) => entry.videoId === video.videoId) ?? false;
  return (
    <AppButton
      variant="outline"
      size="sm"
      aria-pressed={saved}
      disabled={!list.data || setSaved.isPending}
      onClick={() => {
        setSaved.mutate({ ...video, saved: !saved });
      }}
    >
      {t(saved ? "music.savedForLater" : "music.watchLater")}
    </AppButton>
  );
};
