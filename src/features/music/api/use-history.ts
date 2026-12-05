"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import type { HistoryEntry } from "@/features/music/types/progress";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

/** The user's history: their Progress, newest first. */
export const useHistory = () =>
  useQuery({
    queryKey: queryKeys.music.history.queryKey,
    queryFn: () => fetchJson<HistoryEntry[]>(ROUTES.musicProgressApi),
    // The player saves outside TanStack Query, so a cached list may miss the video just watched
    staleTime: 0,
  });

/** Removes one video from the user's history. */
export const useRemoveFromHistory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (videoId: string) =>
      fetchJson(`${ROUTES.musicProgressApi}/${videoId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.music.history.queryKey }),
  });
};
