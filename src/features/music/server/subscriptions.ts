import { and, asc, eq } from "drizzle-orm";

import type { SubscriptionInput } from "@/features/music/api/subscription-input";
import type { Subscription } from "@/features/music/types/subscription";
import { db } from "@/lib/db/drizzle";
import { subscriptions } from "@/lib/db/schema";

/** The channels the user subscribed to, by name. */
export const listSubscriptions = async (userId: string): Promise<Subscription[]> =>
  db
    .select({
      channelId: subscriptions.channelId,
      name: subscriptions.name,
      thumbnail: subscriptions.thumbnail,
    })
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .orderBy(asc(subscriptions.name));

/** Subscribes the user to the channel; subscribing again refreshes its name and avatar. */
export const subscribe = async (userId: string, channelId: string, input: SubscriptionInput) => {
  await db
    .insert(subscriptions)
    .values({ userId, channelId, ...input })
    .onConflictDoUpdate({
      target: [subscriptions.userId, subscriptions.channelId],
      // $onUpdate does not run on an upsert's update
      set: { ...input, updatedAt: new Date() },
    });
};

export const unsubscribe = async (userId: string, channelId: string) => {
  await db
    .delete(subscriptions)
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.channelId, channelId)));
};
