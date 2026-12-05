import { NextResponse } from "next/server";

import { videoIdParam } from "@/features/music/api/progress-input";
import { getNowPlaying } from "@/features/music/server/now-playing";
import { parseInput, withUser } from "@/lib/auth/middleware";

/** The video, its Skip Segments for the user and the list of ?list=, for Now Playing. */
export const GET = withUser(
  async (request: Request, ctx: { params: Promise<{ id: string }> }, user) => {
    const id = parseInput((await ctx.params).id, videoIdParam);
    if (!id.ok) return id.response;
    const list = new URL(request.url).searchParams.get("list");
    return NextResponse.json(await getNowPlaying(id.data, list, user));
  },
);
