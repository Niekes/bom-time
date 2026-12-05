import { streamFromInvidious } from "@/features/music/server/invidious";
import { withUser } from "@/lib/auth/middleware";

export const GET = withUser(
  async (request: Request, ctx: { params: Promise<{ path: string[] }> }) =>
    streamFromInvidious((await ctx.params).path.join("/"), request),
);
