"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { ROUTES } from "@/const/routes";
import { useSetSubscribed, useSubscriptions } from "@/features/music/api/use-subscriptions";
import { ListSkeleton } from "@/features/music/components/skeletons";

/** The channels the user subscribed to, each with a way to unsubscribe. */
export const SubscriptionsPanel = () => {
  const t = useTranslations();
  const subscriptions = useSubscriptions();
  const setSubscribed = useSetSubscribed();

  if (subscriptions.isPending) return <ListSkeleton />;
  if (!subscriptions.data) return <p role="alert">{t("music.subscriptionsFailed")}</p>;
  if (subscriptions.data.length === 0) return <p>{t("music.noSubscriptions")}</p>;
  return (
    <ul className="grid gap-4">
      {subscriptions.data.map((channel) => (
        <li key={channel.channelId} className="flex items-center gap-3">
          <Link
            href={`${ROUTES.musicChannel}/${channel.channelId}`}
            className="group flex min-w-0 flex-1 items-center gap-3"
          >
            <span className="size-12 shrink-0 overflow-hidden rounded-full bg-muted">
              {/* unoptimized: Next's optimizer would fetch the proxy without the session cookie */}
              {channel.thumbnail && (
                <Image src={channel.thumbnail} alt="" width={48} height={48} unoptimized />
              )}
            </span>
            <span className="truncate font-medium group-hover:underline">{channel.name}</span>
          </Link>
          <AppButton
            variant="ghost"
            size="sm"
            disabled={setSubscribed.isPending}
            aria-label={t("music.unsubscribeFrom", { name: channel.name })}
            onClick={() => {
              setSubscribed.mutate({ ...channel, subscribed: false });
            }}
          >
            {t("music.unsubscribe")}
          </AppButton>
        </li>
      ))}
    </ul>
  );
};
