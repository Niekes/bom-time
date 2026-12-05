"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import type { SearchPage } from "@/features/music/types/search";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

/** YouTube search results, a page at a time ("load more"). */
export const useSearch = (query: string) =>
  useInfiniteQuery({
    queryKey: queryKeys.music.search(query).queryKey,
    queryFn: ({ pageParam }) =>
      fetchJson<SearchPage>(
        `${ROUTES.musicSearchApi}?${new URLSearchParams({ q: query, page: String(pageParam) })}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (last) => last.next ?? undefined,
    // The route already reports Invidious down; three retries only delay the message
    retry: 1,
  });
