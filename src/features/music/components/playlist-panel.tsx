"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { SavePlaylistButton } from "@/features/music/components/save-playlist-button";
import { isShuffled, restartList } from "@/features/music/hooks/use-play-queue";
import type { Playlist } from "@/features/music/types/playlist";
import { watchPath } from "@/features/music/utils/paths";

type Props = {
  playlist: Playlist;
  /** How many videos Music plays of a longer Playlist; null when it plays them all */
  cappedAt: number | null;
};

/**
 * A Playlist: its owner and size, Play (a random video first with Shuffle, else the first),
 * Save, and its videos.
 */
export const PlaylistPanel = ({ playlist, cappedAt }: Props) => {
  const t = useTranslations();
  const router = useRouter();
  const { playlistId, title, author, videoCount, videos } = playlist;
  const list = { id: playlistId, title, videos, shuffles: true };
  const play = () => {
    const index = isShuffled(list) ? Math.floor(Math.random() * videos.length) : 0;
    const first = videos[index];
    if (!first) return;
    restartList(playlistId);
    router.push(watchPath(first.videoId, playlistId));
  };
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {[author, t("music.playlistVideos", { count: videoCount })].join(" · ")}
      </p>
      {cappedAt !== null && (
        <p className="text-sm">{t("music.playlistCapped", { max: cappedAt })}</p>
      )}
      <div className="flex gap-2">
        <AppButton size="sm" onClick={play}>
          {t("music.play")}
        </AppButton>
        <SavePlaylistButton playlist={{ playlistId, title, author }} />
      </div>
      {videos.length === 0 ? <p>{t("music.playlistEmpty")}</p> : <PlaylistVideos list={list} />}
    </div>
  );
};
