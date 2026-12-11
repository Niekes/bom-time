import type { SavedPlaylistInput } from "@/features/music/api/saved-playlist-input";

/** A Playlist in the user's collection (glossary: Saved Playlist). */
export type SavedPlaylist = SavedPlaylistInput & { playlistId: string };

/** A Saved Playlist as the user's collection lists it: YouTube's video count, null when it no longer loads. */
export type SavedPlaylistEntry = SavedPlaylist & { videoCount: number | null };
