import { z } from "zod";

/** A YouTube channel id: UC and 22 characters. */
export const CHANNEL_ID_ONLY = /^UC[\w-]{22}$/;

export const channelVideosInput = z.object({
  id: z.string().regex(CHANNEL_ID_ONLY),
  // Invidious's opaque token for the next page: base64url with %-escaped padding, about 5000
  // characters; no &, /, ? or #, so it cannot change the path to Invidious
  continuation: z
    .string()
    .regex(/^[\w%=-]+$/)
    .max(8000)
    .optional(),
});
