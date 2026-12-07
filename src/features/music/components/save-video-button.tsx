"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useSavedVideos, useSetSavedVideo } from "@/features/music/api/use-saved-videos";
import { HeartIcon } from "@/features/music/components/player-icons";
import type { SavedVideo } from "@/features/music/types/saved-videos";

/** The heart: marks the video as a Favourite, or unmarks it when it already is one. */
export const SaveVideoButton = ({ video }: { video: SavedVideo }) => {
  const t = useTranslations();
  const list = useSavedVideos();
  const setSaved = useSetSavedVideo();
  const saved = list.data?.some((entry) => entry.videoId === video.videoId) ?? false;
  return (
    <AppButton
      variant="ghost"
      size="icon"
      aria-pressed={saved}
      aria-label={t("music.favourite", { title: video.title })}
      disabled={!list.data || setSaved.isPending}
      onClick={() => {
        setSaved.mutate({ ...video, saved: !saved });
      }}
    >
      <HeartIcon filled={saved} />
    </AppButton>
  );
};
