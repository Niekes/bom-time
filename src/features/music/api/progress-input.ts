import { z } from "zod";

import { CHANNEL_ID_ONLY } from "@/features/music/api/channel-input";
import { VIDEO_ID_ONLY } from "@/features/music/utils/links";

/** The video a route is about (Progress, Saved Videos), from the URL. */
export const videoIdParam = z.string().regex(VIDEO_ID_ONLY);

const seconds = z
  .number()
  .min(0)
  .max(24 * 3600);

/** What the player saves: where it is, and a snapshot of the video for the history. */
export const progressInput = z.object({
  position: seconds,
  duration: seconds.positive(),
  title: z.string().max(500),
  author: z.string().max(200),
  authorId: z.string().regex(CHANNEL_ID_ONLY),
  /** When it was saved, in Unix milliseconds: only Progress kept Offline and sent later has it */
  at: z.number().int().positive().optional(),
});

export type ProgressInput = z.infer<typeof progressInput>;
