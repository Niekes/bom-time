import { and, desc, eq } from "drizzle-orm";

import type { SavedPlaylistInput } from "@/features/music/api/saved-playlist-input";
import type { Filed } from "@/features/music/types/folder";
import type { SavedPlaylist } from "@/features/music/types/saved-playlist";
import { db } from "@/lib/db/drizzle";
import { savedPlaylists } from "@/lib/db/schema";

// shortcut: the collection (and so each Folder, filtered from it) shows the latest 200 playlists, add paging if anyone saves more
const LIST_LIMIT = 200;

/** The user's Saved Playlists, newest saved first, each with the Folder it is in. */
export const listSavedPlaylists = async (userId: string): Promise<(SavedPlaylist & Filed)[]> =>
  db
    .select({
      playlistId: savedPlaylists.playlistId,
      title: savedPlaylists.title,
      author: savedPlaylists.author,
      folderId: savedPlaylists.folderId,
    })
    .from(savedPlaylists)
    .where(eq(savedPlaylists.userId, userId))
    .orderBy(desc(savedPlaylists.createdAt))
    .limit(LIST_LIMIT);

/** Saves the Playlist; saving it again keeps its place. */
export const savePlaylist = async (
  userId: string,
  playlistId: string,
  input: SavedPlaylistInput,
) => {
  await db
    .insert(savedPlaylists)
    .values({ userId, playlistId, ...input })
    .onConflictDoNothing();
};

export const removeSavedPlaylist = async (userId: string, playlistId: string) => {
  await db
    .delete(savedPlaylists)
    .where(and(eq(savedPlaylists.userId, userId), eq(savedPlaylists.playlistId, playlistId)));
};
