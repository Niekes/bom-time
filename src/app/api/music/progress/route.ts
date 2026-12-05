import { NextResponse } from "next/server";

import { listProgress } from "@/features/music/server/progress";
import { withUser } from "@/lib/auth/middleware";

/** The user's history: their Progress, newest first. */
export const GET = withUser(async (_request: Request, _ctx, user) =>
  NextResponse.json(await listProgress(user.id)),
);
