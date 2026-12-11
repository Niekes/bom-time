import { z } from "zod";

import { playlistIdParam } from "@/features/music/api/saved-playlist-input";
import { MAX_SEARCH_PAGE, type SearchFilter } from "@/features/music/api/search-input";
import { avatarOf, invidious } from "@/features/music/server/invidious";
import type { SearchItem, SearchPage } from "@/features/music/types/search";
import { VIDEO_ID, youtubePlaylistId, youtubeVideoId } from "@/features/music/utils/links";
import { videoThumbnail } from "@/features/music/utils/paths";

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
  z.object({
    type: z.literal("playlist"),
    playlistId: playlistIdParam,
    title: z.string(),
    author: z.string(),
    videoCount: z.number(),
    playlistThumbnail: z.string(),
  }),
]);

// i.ytimg.com/vi/<video id>/…: the playlist's cover is one of its videos
const COVER = new RegExp(`/vi/(${VIDEO_ID})/`);

// Mixes, live streams and anything else the page does not show are dropped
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
  if (result.type === "playlist") {
    const { playlistId, title, author, videoCount, playlistThumbnail } = result;
    const cover = COVER.exec(playlistThumbnail)?.[1];
    const thumbnail = cover ? videoThumbnail(cover) : null;
    return [{ type: "playlist", playlistId, title, author, videoCount, thumbnail }];
  }
  if (result.liveNow || result.isUpcoming) return [];
  const { videoId, title, author, lengthSeconds, published } = result;
  return [
    {
      type: "video",
      videoId,
      title,
      author,
      lengthSeconds,
      published,
      thumbnail: videoThumbnail(videoId),
    },
  ];
};

const CHANNELS_SHOWN = 3;

// Invidious's JSON answer, cached for `revalidate` seconds; null when it fails
const invidiousJson = async (path: string, params: Record<string, string>, revalidate: number) => {
  const res = await invidious(`${path}?${new URLSearchParams(params)}`, {
    next: { revalidate },
  }).catch(() => null);
  return res?.ok ? ((await res.json().catch(() => null)) as unknown) : null;
};

// What Invidious asks YouTube for each filter: long ones are videos over 20 minutes
const FILTER_PARAMS: Record<SearchFilter | "all", Record<string, string>> = {
  all: { type: "all" },
  video: { type: "video" },
  long: { type: "video", duration: "long" },
  channel: { type: "channel" },
  playlist: { type: "playlist" },
};

// The raw results, or null when Invidious fails; cached for ten minutes
const results = async (params: Record<string, string>) => {
  const body = await invidiousJson("api/v1/search", params, 600);
  return Array.isArray(body) ? (body as unknown[]) : null;
};

/**
 * One page of YouTube search results through Invidious. YouTube's mixed results rarely hold
 * channels, so the first page opens with the best channel matches from a channel search;
 * a filter asks for its kind alone. Most viewed come first.
 */
export const searchYouTube = async (
  query: string,
  page: number,
  filter?: SearchFilter,
): Promise<{ ok: true; page: SearchPage } | { ok: false }> => {
  const [mixed, channels] = await Promise.all([
    // Most viewed first, without saying so: the best-known version before covers
    results({
      q: query,
      page: String(page),
      sort: "view_count",
      ...FILTER_PARAMS[filter ?? "all"],
    }),
    page === 1 && !filter ? results({ q: query, type: "channel" }) : [],
  ]);
  if (!mixed) return { ok: false };
  const items = [
    ...(channels ?? []).flatMap(toItem).slice(0, CHANNELS_SHOWN),
    ...mixed.flatMap(toItem),
  ];
  const next = mixed.length > 0 && page < MAX_SEARCH_PAGE ? page + 1 : null;
  return { ok: true, page: { items, next } };
};

const suggestionsSchema = z.object({ suggestions: z.array(z.string()) });

/**
 * YouTube's Search Suggestions for what is typed, in the user's region (Invidious fixes their
 * language to English); none for a pasted YouTube link, which opens directly, or when Invidious
 * fails. Cached for an hour.
 */
export const suggestYouTube = async (query: string, locale: string) => {
  if (youtubeVideoId(query) || youtubePlaylistId(query)) return [];
  const region = locale === "pt-BR" ? "BR" : "DE";
  const body = await invidiousJson("api/v1/search/suggestions", { q: query, region }, 3600);
  return suggestionsSchema.safeParse(body).data?.suggestions ?? [];
};
