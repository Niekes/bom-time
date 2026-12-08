"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppConfirm } from "@/components/app-confirm";
import { useSavedVideos, useSetSavedVideo } from "@/features/music/api/use-saved-videos";
import type { SavedVideo } from "@/features/music/types/saved-videos";
import { toastWhen } from "@/lib/toast";

/** The heart: marks the video as a Favourite, or unmarks it after asking when it already is one. */
export const SaveVideoButton = ({ video }: { video: SavedVideo }) => {
  const t = useTranslations();
  const list = useSavedVideos();
  const setSaved = useSetSavedVideo();
  const [asking, setAsking] = useState(false);
  const saved = list.data?.some((entry) => entry.videoId === video.videoId) ?? false;
  const setAndTell = (next: boolean) => {
    toastWhen(
      setSaved.mutateAsync({ ...video, saved: next }),
      t(next ? "toast.favouriteAdded" : "toast.favouriteRemoved"),
      t("toast.failed"),
    );
  };
  return (
    <>
      <AppButton
        variant="ghost"
        size="icon"
        aria-pressed={saved}
        aria-label={t("music.favourite", { title: video.title })}
        disabled={!list.data || setSaved.isPending}
        onClick={() => {
          if (saved) setAsking(true);
          else setAndTell(true);
        }}
      >
        <Heart fill={saved ? "currentColor" : "none"} className="size-5" />
      </AppButton>
      <AppConfirm
        open={asking}
        onClose={() => {
          setAsking(false);
        }}
        onConfirm={() => {
          setAndTell(false);
        }}
        title={t("music.unfavouriteTitle", { title: video.title })}
        text={t("music.unfavouriteText")}
        confirmLabel={t("music.remove")}
        cancelLabel={t("nav.cancel")}
      />
    </>
  );
};
