import { NextResponse } from "next/server";

import { listSavedVideos } from "@/features/music/server/saved-videos";
import { withUser } from "@/lib/auth/middleware";

/** The signed-in user's Saved Videos list, newest saved first. */
export const GET = withUser(async (_request: Request, _ctx, user) =>
  NextResponse.json(await listSavedVideos(user.id)),
);
