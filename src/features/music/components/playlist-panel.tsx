"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { KeepPlaylistButton } from "@/features/music/components/keep-playlist-button";
import { usePlaying } from "@/features/music/components/playing";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { SavePlaylistButton } from "@/features/music/components/save-playlist-button";
import { isShuffled, restartList } from "@/features/music/hooks/use-play-queue";
import type { Playlist } from "@/features/music/types/playlist";

type Props = {
  playlist: Playlist;
  /** How many videos Music plays of a longer Playlist; null when it plays them all */
  cappedAt: number | null;
};

/**
 * A Playlist: its owner and size, Play (a random video first with Shuffle, else the first),
 * Save, keeping it on the phone, and its videos.
 */
export const PlaylistPanel = ({ playlist, cappedAt }: Props) => {
  const t = useTranslations();
  const actions = usePlaying();
  const { playlistId, title, author, videoCount, videos } = playlist;
  const list = { id: playlistId, title, videos, shuffles: true };
  const play = () => {
    const index = isShuffled(list) ? Math.floor(Math.random() * videos.length) : 0;
    const first = videos[index];
    if (!first) return;
    restartList(playlistId);
    actions.play(first.videoId, playlistId);
  };
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {[author, t("music.playlistVideos", { count: videoCount })].join(" · ")}
      </p>
      {cappedAt !== null && (
        <p className="text-sm">{t("music.playlistCapped", { max: cappedAt })}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <AppButton onClick={play}>{t("music.play")}</AppButton>
        <SavePlaylistButton playlist={{ playlistId, title, author }} />
        {/* shortcut: a Playlist names no channel per video, so each copy takes the Playlist's owner (an Album's artist); add the video's author to PlaylistVideo if that misleads */}
        <KeepPlaylistButton
          listId={playlistId}
          videos={videos.map((video) => ({ ...video, author }))}
        />
      </div>
      {videos.length === 0 ? <p>{t("music.playlistEmpty")}</p> : <PlaylistVideos list={list} />}
    </div>
  );
};
