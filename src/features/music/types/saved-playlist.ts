import type { SavedPlaylistInput } from "@/features/music/api/saved-playlist-input";
import type { Filed } from "@/features/music/types/folder";

/** A Playlist in the user's collection (glossary: Saved Playlist). */
export type SavedPlaylist = SavedPlaylistInput & { playlistId: string };

/** A Saved Playlist as the user's collection lists it: false when it no longer loads. */
export type SavedPlaylistEntry = SavedPlaylist & Filed & { available: boolean };
