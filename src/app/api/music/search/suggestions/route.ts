import { NextResponse } from "next/server";

import { suggestionsInput } from "@/features/music/api/search-input";
import { suggestYouTube } from "@/features/music/server/search";
import { parseInput, withUser } from "@/lib/auth/middleware";

export const GET = withUser(async (request: Request, _ctx, user) => {
  const input = parseInput({ q: new URL(request.url).searchParams.get("q") }, suggestionsInput);
  if (!input.ok) return input.response;
  return NextResponse.json({ suggestions: await suggestYouTube(input.data.q, user.locale) });
});
