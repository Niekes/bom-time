import { streamFromInvidious } from "@/features/music/server/stream";
import { withUser } from "@/lib/auth/middleware";

export const GET = withUser(
  async (request: Request, ctx: { params: Promise<{ path: string[] }> }) =>
    streamFromInvidious((await ctx.params).path.join("/"), request),
);
