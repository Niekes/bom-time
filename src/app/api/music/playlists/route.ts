import { NextResponse } from "next/server";

import { isPlaylistAvailable } from "@/features/music/server/playlist";
import { listSavedPlaylists } from "@/features/music/server/saved-playlists";
import { withUser } from "@/lib/auth/middleware";

/**
 * The signed-in user's Saved Playlists, newest saved first, each saying whether it still loads
 * (YouTube deleted it or made it private, or Invidious is down).
 */
export const GET = withUser(async (_request: Request, _ctx, user) => {
  const saved = await listSavedPlaylists(user.id);
  return NextResponse.json(
    await Promise.all(
      saved.map(async (entry) => ({
        ...entry,
        available: await isPlaylistAvailable(entry.playlistId),
      })),
    ),
  );
});
