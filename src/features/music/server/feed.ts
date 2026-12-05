import { getChannelVideos } from "@/features/music/server/channel";
import { listSubscriptions } from "@/features/music/server/subscriptions";
import type { Feed } from "@/features/music/types/subscription";
import { mergeFeed } from "@/features/music/utils/feed";

/**
 * The user's Feed from the first page of each subscribed channel's videos, fetched in parallel.
 * A channel Invidious cannot load is left out rather than failing the Feed.
 */
export const getFeed = async (userId: string): Promise<Feed> => {
  const channels = await listSubscriptions(userId);
  const pages = await Promise.all(channels.map(({ channelId }) => getChannelVideos(channelId)));
  const items = mergeFeed(pages.flatMap((page) => (page.ok ? [page.page.items] : [])));
  return { subscribed: channels.length > 0, items };
};
