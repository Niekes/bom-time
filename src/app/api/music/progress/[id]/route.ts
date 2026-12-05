import { NextResponse } from "next/server";

import { progressInput, progressVideoId } from "@/features/music/api/progress-input";
import { deleteProgress, getProgress, saveProgress } from "@/features/music/server/progress";
import { parseBody, parseInput, withUser } from "@/lib/auth/middleware";

type Ctx = { params: Promise<{ id: string }> };

const videoIdOf = async (ctx: Ctx) => parseInput((await ctx.params).id, progressVideoId);

/** The user's saved position in the video, or null. */
export const GET = withUser(async (_request: Request, ctx: Ctx, user) => {
  const id = await videoIdOf(ctx);
  if (!id.ok) return id.response;
  return NextResponse.json(await getProgress(user.id, id.data));
});

export const PUT = withUser(async (request: Request, ctx: Ctx, user) => {
  const id = await videoIdOf(ctx);
  if (!id.ok) return id.response;
  const input = await parseBody(request, progressInput);
  if (!input.ok) return input.response;
  await saveProgress(user.id, id.data, input.data);
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser(async (_request: Request, ctx: Ctx, user) => {
  const id = await videoIdOf(ctx);
  if (!id.ok) return id.response;
  await deleteProgress(user.id, id.data);
  return NextResponse.json({ ok: true });
});
