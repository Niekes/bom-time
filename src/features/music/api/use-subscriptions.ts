"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ROUTES } from "@/const/routes";
import type { Feed, Subscription } from "@/features/music/types/subscription";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

/** The channels the user subscribed to. */
export const useSubscriptions = () =>
  useQuery({
    queryKey: queryKeys.music.subscriptions.queryKey,
    queryFn: () => fetchJson<Subscription[]>(ROUTES.musicSubscriptionsApi),
  });

/** The user's Feed; kept for 15 minutes, or until they subscribe or unsubscribe. */
export const useFeed = () =>
  useQuery({
    queryKey: queryKeys.music.feed.queryKey,
    queryFn: () => fetchJson<Feed>(ROUTES.musicFeedApi),
    staleTime: 15 * 60_000,
  });

/** Subscribes to the channel, or unsubscribes when `subscribed` is false. */
export const useSetSubscribed = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ subscribed, ...channel }: Subscription & { subscribed: boolean }) => {
      const url = `${ROUTES.musicSubscriptionsApi}/${channel.channelId}`;
      if (!subscribed) return fetchJson(url, { method: "DELETE" });
      const { name, thumbnail } = channel;
      return fetchJson(url, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, thumbnail }),
      });
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.music.subscriptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: queryKeys.music.feed.queryKey }),
      ]),
  });
};
