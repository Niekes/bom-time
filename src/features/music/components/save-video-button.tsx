"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useSavedVideos, useSetSavedVideo } from "@/features/music/api/use-saved-videos";
import type { SavedVideo } from "@/features/music/types/saved-videos";

/** Saves the video to Saved Videos, or takes it off when it is already there. */
export const SaveVideoButton = ({ video }: { video: SavedVideo }) => {
  const t = useTranslations();
  const list = useSavedVideos();
  const setSaved = useSetSavedVideo();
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
      {t(saved ? "music.savedToLibrary" : "music.saveToLibrary")}
    </AppButton>
  );
};
