import { NextResponse } from "next/server";

import { videoIdParam } from "@/features/music/api/progress-input";
import { downloadInfo } from "@/features/music/server/download";
import { forParam, withUser } from "@/lib/auth/middleware";

/** The video's Downloads: size, quality and how far each is. */
export const GET = withUser(
  forParam("id", videoIdParam, async (_request, _userId, id) =>
    NextResponse.json(await downloadInfo(id)),
  ),
);
