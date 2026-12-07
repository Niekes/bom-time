"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import type { SearchPage } from "@/features/music/types/search";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

/** YouTube search results, a page at a time ("load more"); playlists only in a Playlist Search. */
export const useSearch = (query: string, type?: "playlist") =>
  useInfiniteQuery({
    queryKey: queryKeys.music.search(query, type).queryKey,
    queryFn: ({ pageParam }) =>
      fetchJson<SearchPage>(
        `${ROUTES.musicSearchApi}?${new URLSearchParams({ q: query, page: String(pageParam), ...(type && { type }) })}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => last.next ?? undefined,
    // The route already reports Invidious down; three retries only delay the message
    retry: 1,
  });
