"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import { fetchSaved, writeSaved } from "@/features/music/api/saved-entries";
import { watchLaterInput } from "@/features/music/api/watch-later-input";
import type { WatchLaterEntry } from "@/features/music/types/watch-later";
import { queryKeys } from "@/lib/query-keys";

/** The user's Watch Later list, newest saved first. */
export const useWatchLater = () =>
  useQuery({
    queryKey: queryKeys.music.watchLater.queryKey,
    queryFn: () => fetchSaved<WatchLaterEntry>(ROUTES.musicWatchLaterApi),
    // Watching to the end removes a video outside TanStack Query
    staleTime: 0,
  });

/** Adds the video to Watch Later, or removes it when `saved` is false. */
export const useSetWatchLater = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ saved, ...video }: WatchLaterEntry & { saved: boolean }) =>
      writeSaved(
        `${ROUTES.musicWatchLaterApi}/${video.videoId}`,
        // Only the snapshot: parsing drops the rest of a whole Video (description, captions)
        saved ? watchLaterInput.parse(video) : null,
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.music.watchLater.queryKey }),
  });
};
