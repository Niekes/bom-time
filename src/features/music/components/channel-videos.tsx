"use client";

import { useTranslations } from "next-intl";

import { useChannelVideos } from "@/features/music/api/use-channel-videos";
import { LoadMore } from "@/features/music/components/load-more";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";

/** A channel's videos, newest first, with "load more". */
export const ChannelVideos = ({ channelId }: { channelId: string }) => {
  const t = useTranslations();
  const videos = useChannelVideos(channelId);

  if (videos.isPending) return <VideoGridSkeleton />;
  if (!videos.data) return <p role="alert">{t("music.upstream")}</p>;
  const items = videos.data.pages.flatMap((page) => page.items);
  if (items.length === 0) return <p>{t("music.noVideos")}</p>;
  return (
    <>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((video) => (
          <li key={video.videoId}>
            <VideoCard video={video} list={channelId} />
          </li>
        ))}
      </ul>
      <LoadMore query={videos} />
    </>
  );
};
