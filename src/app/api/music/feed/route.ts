import { NextResponse } from "next/server";

import { getFeed } from "@/features/music/server/feed";
import { withUser } from "@/lib/auth/middleware";

/** The signed-in user's Feed. */
export const GET = withUser(async (_request: Request, _ctx, user) =>
  NextResponse.json(await getFeed(user.id)),
);
