"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import { fetchSaved, writeSaved } from "@/features/music/api/saved-entries";
import { SAVED_VIDEOS_LIST, savedVideoInput } from "@/features/music/api/saved-videos-input";
import { followKeptLists } from "@/features/music/hooks/kept-lists";
import type { SavedVideo } from "@/features/music/types/saved-videos";
import { queryKeys } from "@/lib/query-keys";

/** The user's Saved Videos, newest saved first. */
export const useSavedVideos = () =>
  useQuery({
    queryKey: queryKeys.music.savedVideos.queryKey,
    queryFn: () => fetchSaved<SavedVideo>(ROUTES.musicSavedVideosApi),
  });

/** Adds the video to Saved Videos, or removes it when `saved` is false. */
export const useSetSavedVideo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ saved, ...video }: SavedVideo & { saved: boolean }) =>
      writeSaved(
        `${ROUTES.musicSavedVideosApi}/${video.videoId}`,
        // Only the snapshot: parsing drops the rest of a whole Video (its avatar, views and upload date)
        saved ? savedVideoInput.parse(video) : null,
      ),
    onSuccess: () => {
      // Kept Favourites follow at once (ADR 0026)
      void followKeptLists([SAVED_VIDEOS_LIST]);
      return queryClient.invalidateQueries({ queryKey: queryKeys.music.savedVideos.queryKey });
    },
  });
};
