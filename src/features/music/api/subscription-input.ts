import { z } from "zod";

import { ROUTES } from "@/const/routes";
import { CHANNEL_ID_ONLY } from "@/features/music/api/channel-input";
import { GGPHT_PATH } from "@/features/music/utils/links";

/** The channel a Subscription route is about, from the URL. */
export const subscriptionChannelId = z.string().regex(CHANNEL_ID_ONLY);

/** What subscribing keeps of the channel, for the list: its name and avatar on the proxy. */
export const subscriptionInput = z.object({
  name: z.string().trim().min(1).max(200),
  thumbnail: z
    .string()
    .regex(new RegExp(`^${ROUTES.musicStream}/ggpht/${GGPHT_PATH}$`))
    .nullable(),
});

export type SubscriptionInput = z.infer<typeof subscriptionInput>;
