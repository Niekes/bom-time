"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useSearch } from "@/features/music/api/use-search";
import { ChannelCard, VideoCard } from "@/features/music/components/search-results";
import type { SearchItem } from "@/features/music/types/search";

const keyOf = (item: SearchItem) => (item.type === "video" ? item.videoId : item.channelId);

/** The results for one query: videos and channels, with "load more". */
export const SearchPanel = ({ query }: { query: string }) => {
  const t = useTranslations();
  const search = useSearch(query);

  if (search.isPending) return <p className="text-muted-foreground">{t("music.searching")}</p>;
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
            {item.type === "video" ? <VideoCard video={item} /> : <ChannelCard channel={item} />}
          </li>
        ))}
      </ul>
      {search.isFetchNextPageError && (
        <p role="alert" className="mt-6">
          {t("music.upstream")}
        </p>
      )}
      {search.hasNextPage && (
        <AppButton
          variant="outline"
          className="mt-6"
          disabled={search.isFetchingNextPage}
          onClick={() => void search.fetchNextPage()}
        >
          {t("music.loadMore")}
        </AppButton>
      )}
    </>
  );
};
