import { z } from "zod";

import { CHANNEL_ID_ONLY } from "@/features/music/api/channel-input";
import { avatarOf, invidious } from "@/features/music/server/invidious";
import { toItem } from "@/features/music/server/search";
import type { Channel, ChannelVideosPage } from "@/features/music/types/channel";

const channelSchema = z.object({
  authorId: z.string(),
  author: z.string(),
  subCount: z.number(),
  description: z.string(),
  authorThumbnails: z.array(z.object({ url: z.string(), width: z.number() })),
});

// Channels change slowly; ten minutes keeps new uploads close
const CACHE = { next: { revalidate: 600 } };

/** The channel's header from Invidious; an unknown channel is notFound. */
export const getChannel = async (
  id: string,
): Promise<{ ok: true; channel: Channel } | { ok: false; reason: "notFound" | "upstream" }> => {
  if (!CHANNEL_ID_ONLY.test(id)) return { ok: false, reason: "notFound" };
  const res = await invidious(`api/v1/channels/${id}`, CACHE).catch(() => null);
  if (res?.status === 404) return { ok: false, reason: "notFound" };
  const parsed = channelSchema.safeParse(res?.ok ? await res.json().catch(() => null) : null);
  if (!parsed.success) return { ok: false, reason: "upstream" };
  const { authorId, author, subCount, description, authorThumbnails } = parsed.data;
  return {
    ok: true,
    channel: {
      channelId: authorId,
      name: author,
      subCount,
      description,
      thumbnail: avatarOf(authorThumbnails),
    },
  };
};

const videosSchema = z.object({ videos: z.array(z.unknown()), continuation: z.string().nullish() });

/**
 * A page of the channel's videos, newest first. The videos tab holds no Shorts, and live and
 * upcoming streams are dropped.
 */
export const getChannelVideos = async (
  id: string,
  continuation?: string,
): Promise<{ ok: true; page: ChannelVideosPage } | { ok: false }> => {
  if (!CHANNEL_ID_ONLY.test(id)) return { ok: false };
  const query = continuation ? `?${new URLSearchParams({ continuation })}` : "";
  const res = await invidious(`api/v1/channels/${id}/videos${query}`, CACHE).catch(() => null);
  const parsed = videosSchema.safeParse(res?.ok ? await res.json().catch(() => null) : null);
  if (!parsed.success) return { ok: false };
  const items = parsed.data.videos.flatMap(toItem).filter((item) => item.type === "video");
  return { ok: true, page: { items, next: parsed.data.continuation || null } };
};
