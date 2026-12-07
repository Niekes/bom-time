import { playlistIdParam, savedPlaylistInput } from "@/features/music/api/saved-playlist-input";
import { removeSavedPlaylist, savePlaylist } from "@/features/music/server/saved-playlists";
import { deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

export const PUT = withUser(
  forParam("id", playlistIdParam, writeBody(savedPlaylistInput, savePlaylist)),
);

export const DELETE = withUser(forParam("id", playlistIdParam, deleteRow(removeSavedPlaylist)));
