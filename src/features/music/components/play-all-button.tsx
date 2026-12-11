"use client";

import { Play, Shuffle } from "lucide-react";
import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { isShuffled, restartList } from "@/features/music/hooks/use-play-queue";
import { usePlaying } from "@/features/music/hooks/use-playing";
import type { PlaybackList } from "@/features/music/types/playlist";

/**
 * Plays a list (a Playlist or the Favourites), taking the room its row leaves: a random video
 * first with Shuffle, its icon saying so, else the first.
 */
export const PlayAllButton = ({ list }: { list: PlaybackList }) => {
  const t = useTranslations();
  const { play } = usePlaying();
  // Read on render: Shuffle is switched in the Playing View, and closing it renders this again
  const shuffled = isShuffled(list);
  const Icon = shuffled ? Shuffle : Play;
  return (
    <AppButton
      className="flex-1"
      onClick={() => {
        const index = shuffled ? Math.floor(Math.random() * list.videos.length) : 0;
        const first = list.videos[index];
        if (!first) return;
        restartList(list.id);
        play(first.videoId, list.id);
      }}
    >
      <Icon aria-hidden="true" />
      {t("music.play")}
    </AppButton>
  );
};
