"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import { fetchSaved, writeSaved } from "@/features/music/api/saved-entries";
import type { SavedPlaylist, SavedPlaylistEntry } from "@/features/music/types/saved-playlist";
import { queryKeys } from "@/lib/query-keys";

/** The user's Saved Playlists, newest saved first, each saying whether it still loads. */
export const useSavedPlaylists = () =>
  useQuery({
    queryKey: queryKeys.music.savedPlaylists.queryKey,
    queryFn: () => fetchSaved<SavedPlaylistEntry>(ROUTES.musicPlaylistsApi),
  });

/** Saves the Playlist, or removes it when `saved` is false. */
export const useSetSavedPlaylist = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ saved, playlistId, title, author }: SavedPlaylist & { saved: boolean }) =>
      writeSaved(`${ROUTES.musicPlaylistsApi}/${playlistId}`, saved ? { title, author } : null),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.music.savedPlaylists.queryKey }),
  });
};
