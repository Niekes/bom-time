import { z } from "zod";

import { CHANNEL_ID_ONLY } from "@/features/music/api/channel-input";

/** What saving a video for later keeps of it, so the list shows it without asking Invidious. */
export const savedVideoInput = z.object({
  title: z.string().max(500),
  author: z.string().max(200),
  authorId: z.string().regex(CHANNEL_ID_ONLY),
  lengthSeconds: z
    .int()
    .min(0)
    .max(24 * 3600),
});

export type SavedVideoInput = z.infer<typeof savedVideoInput>;
