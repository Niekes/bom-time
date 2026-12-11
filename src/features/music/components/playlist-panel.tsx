"use client";

import { useTranslations } from "next-intl";

import { ListActions } from "@/features/music/components/list-actions";
import { PlayAllButton } from "@/features/music/components/play-all-button";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { SavePlaylistButton } from "@/features/music/components/save-playlist-button";
import type { Playlist } from "@/features/music/types/playlist";

type Props = {
  playlist: Playlist;
  /** How many videos Music plays of a longer Playlist; null when it plays them all */
  cappedAt: number | null;
};

/** A Playlist: its owner and size, one row of Play, Save and keeping it on the phone, and its videos. */
export const PlaylistPanel = ({ playlist, cappedAt }: Props) => {
  const t = useTranslations();
  const { playlistId, title, author, videoCount, videos } = playlist;
  return (
    <div className="grid gap-4">
      <p className="text-center text-sm text-muted-foreground">
        {[author, t("music.playlistVideos", { count: videoCount })].join(" · ")}
      </p>
      {cappedAt !== null && (
        <p className="text-center text-sm">{t("music.playlistCapped", { max: cappedAt })}</p>
      )}
      <ListActions listId={playlistId} videos={videos}>
        <PlayAllButton list={{ id: playlistId, title, videos, shuffles: true }} />
        <SavePlaylistButton playlist={{ playlistId, title, author }} />
      </ListActions>
      {videos.length === 0 ? (
        <p>{t("music.playlistEmpty")}</p>
      ) : (
        <PlaylistVideos videos={videos} listId={playlistId} />
      )}
    </div>
  );
};
