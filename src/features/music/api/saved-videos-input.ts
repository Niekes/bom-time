import { z } from "zod";

import { CHANNEL_ID_ONLY } from "@/features/music/api/channel-input";

/** The list id that plays Saved Videos (the Favourites), as on YouTube. */
export const SAVED_VIDEOS_LIST = "WL";

// shortcut: the list shows the latest 200 videos, add paging if anyone saves more
/** How many Favourites the list holds at most, newest first. */
export const SAVED_VIDEOS_LIMIT = 200;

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
