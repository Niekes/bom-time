import { moveInput } from "@/features/music/api/folder-input";
import { playlistIdParam, savedPlaylistInput } from "@/features/music/api/saved-playlist-input";
import { filePlaylist } from "@/features/music/server/folders";
import { removeSavedPlaylist, savePlaylist } from "@/features/music/server/saved-playlists";
import { changeBody, deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

export const PUT = withUser(
  forParam("id", playlistIdParam, writeBody(savedPlaylistInput, savePlaylist)),
);

export const DELETE = withUser(forParam("id", playlistIdParam, deleteRow(removeSavedPlaylist)));

/** Moves the Saved Playlist into a Folder, or to the top for null. */
export const PATCH = withUser(forParam("id", playlistIdParam, changeBody(moveInput, filePlaylist)));
