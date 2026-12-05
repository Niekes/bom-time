import { NextResponse } from "next/server";

import { progressInput, videoIdParam } from "@/features/music/api/progress-input";
import { deleteProgress, getProgress, saveProgress } from "@/features/music/server/progress";
import { deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

/** The user's saved position in the video, or null. */
export const GET = withUser(
  forParam("id", videoIdParam, async (_request, userId, id) =>
    NextResponse.json(await getProgress(userId, id)),
  ),
);

export const PUT = withUser(forParam("id", videoIdParam, writeBody(progressInput, saveProgress)));

export const DELETE = withUser(forParam("id", videoIdParam, deleteRow(deleteProgress)));
