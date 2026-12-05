import { NextResponse } from "next/server";

import { subscriptionChannelId, subscriptionInput } from "@/features/music/api/subscription-input";
import { subscribe, unsubscribe } from "@/features/music/server/subscriptions";
import { parseBody, parseInput, withUser } from "@/lib/auth/middleware";

type Ctx = { params: Promise<{ channelId: string }> };
type Change = (request: Request, userId: string, channelId: string) => Promise<Response | null>;

/** Runs the change for the channel in the URL once its id checks out; null means done. */
const forChannel = (change: Change) => async (request: Request, ctx: Ctx, user: { id: string }) => {
  const id = parseInput((await ctx.params).channelId, subscriptionChannelId);
  if (!id.ok) return id.response;
  return (await change(request, user.id, id.data)) ?? NextResponse.json({ ok: true });
};

export const PUT = withUser(
  forChannel(async (request, userId, channelId) => {
    const input = await parseBody(request, subscriptionInput);
    if (!input.ok) return input.response;
    await subscribe(userId, channelId, input.data);
    return null;
  }),
);

export const DELETE = withUser(
  forChannel(async (_request, userId, channelId) => {
    await unsubscribe(userId, channelId);
    return null;
  }),
);
