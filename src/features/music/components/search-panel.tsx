"use client";

import { useTranslations } from "next-intl";

import { useSearch } from "@/features/music/api/use-search";
import { LoadMore } from "@/features/music/components/load-more";
import { ChannelCard, PlaylistCard, VideoCard } from "@/features/music/components/search-results";
import { VideoGridSkeleton } from "@/features/music/components/skeletons";
import type { SearchItem } from "@/features/music/types/search";

const keyOf = (item: SearchItem) => {
  if (item.type === "video") return item.videoId;
  return item.type === "channel" ? item.channelId : item.playlistId;
};

const Card = ({ item }: { item: SearchItem }) => {
  if (item.type === "video") return <VideoCard video={item} />;
  return item.type === "channel" ? (
    <ChannelCard channel={item} />
  ) : (
    <PlaylistCard playlist={item} />
  );
};

/** The results for one query: videos, channels and playlists (or playlists only), with "load more". */
export const SearchPanel = ({ query, type }: { query: string; type?: "playlist" | undefined }) => {
  const t = useTranslations();
  const search = useSearch(query, type);

  if (search.isPending) return <VideoGridSkeleton />;
  if (!search.data) return <p role="alert">{t("music.upstream")}</p>;
  // YouTube repeats results across pages
  const items = [
    ...new Map(search.data.pages.flatMap((page) => page.items).map((i) => [keyOf(i), i])).values(),
  ];
  if (items.length === 0) return <p>{t("music.noResults")}</p>;
  return (
    <>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={keyOf(item)}>
            <Card item={item} />
          </li>
        ))}
      </ul>
      <LoadMore query={search} />
    </>
  );
};
