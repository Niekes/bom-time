import { NextResponse } from "next/server";

import { channelVideosInput } from "@/features/music/api/channel-input";
import { getChannelVideos } from "@/features/music/server/channel";
import { parseInput, withUser } from "@/lib/auth/middleware";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withUser(async (request: Request, ctx: Ctx) => {
  const continuation = new URL(request.url).searchParams.get("continuation") ?? undefined;
  const input = parseInput({ id: (await ctx.params).id, continuation }, channelVideosInput);
  if (!input.ok) return input.response;
  const result = await getChannelVideos(input.data.id, input.data.continuation);
  if (!result.ok) return NextResponse.json({ error: "Invidious unreachable" }, { status: 502 });
  return NextResponse.json(result.page);
});
