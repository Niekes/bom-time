import { NextResponse } from "next/server";

import { searchInput } from "@/features/music/api/search-input";
import { withProgress } from "@/features/music/server/progress";
import { searchYouTube } from "@/features/music/server/search";
import { parseInput, withUser } from "@/lib/auth/middleware";

export const GET = withUser(async (request: Request, _ctx, user) => {
  const params = new URL(request.url).searchParams;
  const input = parseInput(
    {
      q: params.get("q"),
      page: params.get("page") ?? undefined,
      type: params.get("type") ?? undefined,
    },
    searchInput,
  );
  if (!input.ok) return input.response;
  const result = await searchYouTube(input.data.q, input.data.page, input.data.type);
  if (!result.ok) return NextResponse.json({ error: "Invidious unreachable" }, { status: 502 });
  return NextResponse.json(await withProgress(user.id, result.page));
});
