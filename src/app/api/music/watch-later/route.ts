import { NextResponse } from "next/server";

import { listWatchLater } from "@/features/music/server/watch-later";
import { withUser } from "@/lib/auth/middleware";

/** The signed-in user's Watch Later list, newest saved first. */
export const GET = withUser(async (_request: Request, _ctx, user) =>
  NextResponse.json(await listWatchLater(user.id)),
);
