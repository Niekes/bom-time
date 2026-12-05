import { subscriptionChannelId, subscriptionInput } from "@/features/music/api/subscription-input";
import { subscribe, unsubscribe } from "@/features/music/server/subscriptions";
import { deleteRow, forParam, withUser, writeBody } from "@/lib/auth/middleware";

export const PUT = withUser(
  forParam("channelId", subscriptionChannelId, writeBody(subscriptionInput, subscribe)),
);

export const DELETE = withUser(
  forParam("channelId", subscriptionChannelId, deleteRow(unsubscribe)),
);
