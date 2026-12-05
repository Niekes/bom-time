"use client";

import { useInfiniteQuery } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import type { ChannelVideosPage } from "@/features/music/types/channel";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

/** A channel's videos, newest first, a page at a time ("load more"). */
export const useChannelVideos = (channelId: string) =>
  useInfiniteQuery({
    queryKey: queryKeys.music.channelVideos(channelId).queryKey,
    queryFn: ({ pageParam }) =>
      fetchJson<ChannelVideosPage>(
        `${ROUTES.musicChannelApi}/${channelId}/videos${pageParam ? `?${new URLSearchParams({ continuation: pageParam })}` : ""}`,
      ),
    initialPageParam: "",
    getNextPageParam: (last) => last.next ?? undefined,
    // The route already reports Invidious down; three retries only delay the message
    retry: 1,
  });
