import { z } from "zod";

import { ROUTES } from "@/const/routes";
import { MAX_SEARCH_PAGE } from "@/features/music/api/search-input";
import { GGPHT_PATH, invidious } from "@/features/music/server/invidious";
import type { SearchItem, SearchPage } from "@/features/music/types/search";

// Absolute or protocol-relative; channel pages use googleusercontent, which serves the same paths
const GGPHT = new RegExp(`^(?:https:)?//yt3\\.(?:ggpht|googleusercontent)\\.com/(${GGPHT_PATH})$`);

const resultSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("video"),
    videoId: z.string(),
    title: z.string(),
    author: z.string(),
    lengthSeconds: z.number(),
    published: z.number(),
    liveNow: z.boolean(),
    isUpcoming: z.boolean(),
  }),
  z.object({
    type: z.literal("channel"),
    authorId: z.string(),
    author: z.string(),
    subCount: z.number(),
    authorThumbnails: z.array(z.object({ url: z.string(), width: z.number() })),
  }),
]);

// Invidious serves YouTube's channel images under /ggpht, so the browser never contacts Google
export const avatarOf = (thumbnails: { url: string; width: number }[]) => {
  const url = (thumbnails.find((thumbnail) => thumbnail.width >= 76) ?? thumbnails.at(-1))?.url;
  const path = url && GGPHT.exec(url)?.[1];
  return path ? `${ROUTES.musicStream}/ggpht/${path}` : null;
};

// Playlists, live streams and anything else the page does not show are dropped
export const toItem = (raw: unknown): SearchItem[] => {
  const parsed = resultSchema.safeParse(raw);
  if (!parsed.success) return [];
  const result = parsed.data;
  if (result.type === "channel") {
    const { authorId, author, subCount, authorThumbnails } = result;
    return [
      {
        type: "channel",
        channelId: authorId,
        name: author,
        subCount,
        thumbnail: avatarOf(authorThumbnails),
      },
    ];
  }
  if (result.liveNow || result.isUpcoming) return [];
  const { videoId, title, author, lengthSeconds, published } = result;
  const thumbnail = `${ROUTES.musicStream}/vi/${videoId}/mqdefault.jpg`;
  return [{ type: "video", videoId, title, author, lengthSeconds, published, thumbnail }];
};

const CHANNELS_SHOWN = 3;

// The raw results, or null when Invidious fails; cached for ten minutes
const results = async (params: Record<string, string>) => {
  const res = await invidious(`api/v1/search?${new URLSearchParams(params)}`, {
    next: { revalidate: 600 },
  }).catch(() => null);
  const body: unknown = res?.ok ? await res.json().catch(() => null) : null;
  return Array.isArray(body) ? (body as unknown[]) : null;
};

/**
 * One page of YouTube search results through Invidious. YouTube's mixed results rarely hold
 * channels, so the first page opens with the best channel matches from a channel search.
 */
export const searchYouTube = async (
  query: string,
  page: number,
): Promise<{ ok: true; page: SearchPage } | { ok: false }> => {
  const [mixed, channels] = await Promise.all([
    results({ q: query, page: String(page), type: "all" }),
    page === 1 ? results({ q: query, type: "channel" }) : [],
  ]);
  if (!mixed) return { ok: false };
  const items = [
    ...(channels ?? []).flatMap(toItem).slice(0, CHANNELS_SHOWN),
    ...mixed.flatMap(toItem),
  ];
  const next = mixed.length > 0 && page < MAX_SEARCH_PAGE ? page + 1 : null;
  return { ok: true, page: { items, next } };
};
