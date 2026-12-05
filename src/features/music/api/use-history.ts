"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { deleteProgress, fetchHistory } from "@/features/music/api/saved-progress";
import { queryKeys } from "@/lib/query-keys";

/** The user's history: their Progress, newest first. */
export const useHistory = () =>
  useQuery({
    queryKey: queryKeys.music.history.queryKey,
    queryFn: fetchHistory,
    // The player saves outside TanStack Query, so a cached list may miss the video just watched
    staleTime: 0,
  });

/** Removes one video from the user's history. */
export const useRemoveFromHistory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProgress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.music.history.queryKey }),
  });
};
