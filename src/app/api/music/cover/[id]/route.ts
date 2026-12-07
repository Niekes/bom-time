import { videoIdParam } from "@/features/music/api/progress-input";
import { coverImage } from "@/features/music/server/cover";
import { parseInput, withUser } from "@/lib/auth/middleware";

/** The video's Cover image, or 404 when it has none: show its thumbnail (docs/adr/0022). */
export const GET = withUser(async (_request: Request, ctx: { params: Promise<{ id: string }> }) => {
  const id = parseInput((await ctx.params).id, videoIdParam);
  if (!id.ok) return id.response;
  return coverImage(id.data);
});
