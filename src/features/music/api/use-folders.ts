"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import type { NewFolderInput } from "@/features/music/api/folder-input";
import { fetchSaved, sendJson as send } from "@/features/music/api/saved-entries";
import type { Folder } from "@/features/music/types/folder";
import { queryKeys } from "@/lib/query-keys";

/** Every Folder of the user, by name. */
export const useFolders = () =>
  useQuery({
    queryKey: queryKeys.music.folders.queryKey,
    queryFn: () => fetchSaved<Folder>(ROUTES.musicFoldersApi),
  });

// A folder change can move folders, Saved Playlists and Saved Videos alike
const useRefreshLibrary = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [queryKeys.music.folders, queryKeys.music.savedPlaylists, queryKeys.music.savedVideos].map(
        ({ queryKey }) => queryClient.invalidateQueries({ queryKey }),
      ),
    );
};

/** Makes a Folder at the top or inside another. */
export const useCreateFolder = () => {
  const refresh = useRefreshLibrary();
  return useMutation({
    mutationFn: (input: NewFolderInput) => send(ROUTES.musicFoldersApi, "POST", input),
    onSuccess: refresh,
  });
};

/** Deletes a Folder; what it held moves up a level. */
export const useDeleteFolder = () => {
  const refresh = useRefreshLibrary();
  return useMutation({
    mutationFn: (id: string) => send(`${ROUTES.musicFoldersApi}/${id}`, "DELETE"),
    onSuccess: refresh,
  });
};

const MOVE_URLS = {
  folder: ROUTES.musicFoldersApi,
  playlist: ROUTES.musicPlaylistsApi,
  video: ROUTES.musicSavedVideosApi,
} as const;

/** What can go into a Folder: another Folder, a Saved Playlist or a Saved Video. */
export type Movable = { kind: keyof typeof MOVE_URLS; id: string };

/** Moves a Folder or saved item into a Folder, or to the top for null. */
export const useMove = () => {
  const refresh = useRefreshLibrary();
  return useMutation({
    mutationFn: ({ kind, id, to }: Movable & { to: string | null }) =>
      send(
        `${MOVE_URLS[kind]}/${id}`,
        "PATCH",
        kind === "folder" ? { parentId: to } : { folderId: to },
      ),
    onSuccess: refresh,
  });
};
