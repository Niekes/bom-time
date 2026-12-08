"use client";

import { useTranslations } from "next-intl";

import { SAVED_VIDEOS_LIST } from "@/features/music/api/saved-videos-input";
import { useSavedVideos } from "@/features/music/api/use-saved-videos";
import { KeepPlaylistButton } from "@/features/music/components/keep-playlist-button";
import { LoadFailed } from "@/features/music/components/load-failed";
import { SaveVideoButton } from "@/features/music/components/save-video-button";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import { videoThumbnail } from "@/features/music/utils/paths";

/**
 * The user's Favourites, newest first, each with its heart to unmark it; playing one plays the
 * Favourites like a Playlist, and all of them can be kept on the phone.
 */
export const SavedVideosPanel = () => {
  const t = useTranslations();
  const list = useSavedVideos();

  if (list.isPending) return <VideoGridSkeleton />;
  if (!list.data) return <LoadFailed message={t("music.savedVideosFailed")} retry={list.refetch} />;
  if (list.data.length === 0) return <p>{t("music.savedVideosEmpty")}</p>;
  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        <KeepPlaylistButton listId={SAVED_VIDEOS_LIST} videos={list.data} />
      </div>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.data.map((entry) => (
          <li key={entry.videoId} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <VideoCard
                video={{
                  ...entry,
                  type: "video",
                  published: 0,
                  thumbnail: videoThumbnail(entry.videoId),
                }}
                detail={entry.author}
                list={SAVED_VIDEOS_LIST}
              />
            </div>
            <SaveVideoButton video={entry} />
          </li>
        ))}
      </ul>
    </>
  );
};
