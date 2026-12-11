import { NextResponse } from "next/server";

import { playlistIdParam, savedPlaylistInput } from "@/features/music/api/saved-playlist-input";
import { getPlaylist } from "@/features/music/server/playlist";
import { removeSavedPlaylist, savePlaylist } from "@/features/music/server/saved-playlists";
import { deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

/** The Playlist as Music plays it, and every video it lists when read whole, for a Kept List. */
export const GET = withUser(
  forParam("id", playlistIdParam, async (_request, _userId, id) => {
    const result = await getPlaylist(id);
    return result.ok
      ? NextResponse.json(result)
      : NextResponse.json({ error: "Not found" }, { status: 404 });
  }),
);

export const PUT = withUser(
  forParam("id", playlistIdParam, writeBody(savedPlaylistInput, savePlaylist)),
);

export const DELETE = withUser(forParam("id", playlistIdParam, deleteRow(removeSavedPlaylist)));
