"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import type { SearchFilter } from "@/features/music/api/search-input";
import type { SearchPage } from "@/features/music/types/search";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

/** YouTube search results, a page at a time ("load more"); only the filter's kind when one is set. */
export const useSearch = (query: string, type?: SearchFilter) =>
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

/** YouTube's Search Suggestions for what is typed; none while off or when they fail to load. */
export const useSuggestions = (query: string, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.music.suggestions(query).queryKey,
    queryFn: () =>
      fetchJson<{ suggestions: string[] }>(
        `${ROUTES.musicSuggestionsApi}?${new URLSearchParams({ q: query })}`,
      ),
    enabled,
    // The last letter's suggestions stay up while the next ones load
    placeholderData: keepPreviousData,
    retry: false,
  }).data?.suggestions ?? [];
