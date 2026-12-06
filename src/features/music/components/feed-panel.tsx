"use client";

import { useTranslations } from "next-intl";

import { useFeed } from "@/features/music/api/use-subscriptions";
import { VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import { FEED_DAYS, FEED_LIST } from "@/features/music/utils/feed";

/** The user's Feed: their channels' new videos, newest first, or how to get some. */
export const FeedPanel = () => {
  const t = useTranslations();
  const feed = useFeed();

  if (feed.isPending) return <VideoGridSkeleton />;
  if (!feed.data) return <p role="alert">{t("music.feedFailed")}</p>;
  if (!feed.data.subscribed) return <p>{t("music.feedNoSubscriptions")}</p>;
  if (feed.data.items.length === 0) return <p>{t("music.feedEmpty", { days: FEED_DAYS })}</p>;
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {feed.data.items.map((video) => (
        <li key={video.videoId}>
          <VideoCard video={video} list={FEED_LIST} />
        </li>
      ))}
    </ul>
  );
};
