"use client";

import { useTranslations } from "next-intl";

import { SAVED_VIDEOS_LIST } from "@/features/music/api/saved-videos-input";
import { useSavedVideos } from "@/features/music/api/use-saved-videos";
import { KeepPlaylistButton } from "@/features/music/components/keep-playlist-button";
import { LoadFailed } from "@/features/music/components/load-failed";
import { PlayAllButton } from "@/features/music/components/play-all-button";
import { PlaylistVideos } from "@/features/music/components/playlist-videos";
import { ListSkeleton } from "@/features/music/components/skeletons";

/**
 * The user's Favourites, newest first, played like a Playlist: Play across the width, keeping
 * them on the phone, and the list. The heart that unmarks one is on the Playing View.
 */
export const SavedVideosPanel = () => {
  const t = useTranslations();
  const list = useSavedVideos();

  if (list.isPending) return <ListSkeleton />;
  if (!list.data) return <LoadFailed message={t("music.savedVideosFailed")} retry={list.refetch} />;
  if (list.data.length === 0) return <p>{t("music.savedVideosEmpty")}</p>;
  const videos = list.data;
  return (
    <div className="grid gap-4">
      <PlayAllButton list={{ id: SAVED_VIDEOS_LIST, title: null, videos, shuffles: true }} />
      <div className="flex flex-wrap items-center gap-2">
        <KeepPlaylistButton listId={SAVED_VIDEOS_LIST} videos={videos} />
      </div>
      <PlaylistVideos videos={videos} listId={SAVED_VIDEOS_LIST} />
    </div>
  );
};
