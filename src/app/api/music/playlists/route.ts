import { NextResponse } from "next/server";

import { playlistVideoCount } from "@/features/music/server/playlist";
import { listSavedPlaylists } from "@/features/music/server/saved-playlists";
import { withUser } from "@/lib/auth/middleware";

/**
 * The signed-in user's Saved Playlists, newest saved first, each with YouTube's video count; null
 * when it no longer loads (YouTube deleted it or made it private, or Invidious is down).
 */
export const GET = withUser(async (_request: Request, _ctx, user) => {
  const saved = await listSavedPlaylists(user.id);
  return NextResponse.json(
    await Promise.all(
      saved.map(async (entry) => ({
        ...entry,
        videoCount: await playlistVideoCount(entry.playlistId),
      })),
    ),
  );
});
