import { NextResponse } from "next/server";

import { streamFromInvidious } from "@/features/music/server/invidious";
import { getUser } from "@/lib/db/queries";

export const GET = async (request: Request, ctx: { params: Promise<{ path: string[] }> }) => {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { path } = await ctx.params;
  return streamFromInvidious(path.join("/"), request);
};
