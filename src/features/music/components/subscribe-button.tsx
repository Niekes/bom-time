"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useSetSubscribed, useSubscriptions } from "@/features/music/api/use-subscriptions";
import type { Subscription } from "@/features/music/types/subscription";

/** Subscribes to the channel, or unsubscribes when the user already subscribed. */
export const SubscribeButton = ({ channel }: { channel: Subscription }) => {
  const t = useTranslations();
  const subscriptions = useSubscriptions();
  const setSubscribed = useSetSubscribed();
  const subscribed = subscriptions.data?.some((s) => s.channelId === channel.channelId) ?? false;
  return (
    <AppButton
      variant={subscribed ? "outline" : "primary"}
      size="sm"
      aria-pressed={subscribed}
      disabled={!subscriptions.data || setSubscribed.isPending}
      onClick={() => {
        setSubscribed.mutate({ ...channel, subscribed: !subscribed });
      }}
    >
      {t(subscribed ? "music.subscribed" : "music.subscribe")}
    </AppButton>
  );
};
