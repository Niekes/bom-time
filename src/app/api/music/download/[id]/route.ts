import { NextResponse } from "next/server";

import { videoIdParam } from "@/features/music/api/progress-input";
import { downloadInfo } from "@/features/music/server/download";
import { forParam, withUser } from "@/lib/auth/middleware";

/** Where the video's sound Local Copy comes from: its stream's size and address (ADR 0027). */
export const GET = withUser(
  forParam("id", videoIdParam, async (_request, _userId, id) => {
    const info = await downloadInfo(id);
    return info
      ? NextResponse.json(info)
      : NextResponse.json({ error: "Invidious unreachable" }, { status: 502 });
  }),
);
