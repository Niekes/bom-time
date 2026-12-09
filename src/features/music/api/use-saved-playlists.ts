"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import { fetchSaved, writeSaved } from "@/features/music/api/saved-entries";
import { stopKeeping } from "@/features/music/hooks/kept-lists";
import type { SavedPlaylist, SavedPlaylistEntry } from "@/features/music/types/saved-playlist";
import { queryKeys } from "@/lib/query-keys";

/** The user's Saved Playlists, newest saved first, each with its video count (null when it no longer loads). */
export const useSavedPlaylists = () =>
  useQuery({
    queryKey: queryKeys.music.savedPlaylists.queryKey,
    queryFn: () => fetchSaved<SavedPlaylistEntry>(ROUTES.musicPlaylistsApi),
  });

/** Saves the Playlist, or removes it when `saved` is false and stops keeping it on this phone. */
export const useSetSavedPlaylist = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ saved, playlistId, title, author }: SavedPlaylist & { saved: boolean }) =>
      writeSaved(`${ROUTES.musicPlaylistsApi}/${playlistId}`, saved ? { title, author } : null),
    onSuccess: (_result, { saved, playlistId }) => {
      // Nothing in the Library leads back to an un-saved Kept List (ADR 0026)
      if (!saved) {
        stopKeeping(playlistId).catch((error: unknown) => {
          console.error("Kept List not stopped", error);
        });
      }
      return queryClient.invalidateQueries({ queryKey: queryKeys.music.savedPlaylists.queryKey });
    },
  });
};
