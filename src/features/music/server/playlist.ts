import { z } from "zod";

import { playlistIdParam } from "@/features/music/api/saved-playlist-input";
import { invidious } from "@/features/music/server/invidious";
import type { Playlist, PlaylistVideo } from "@/features/music/types/playlist";

/** Music plays the first 500 videos of a Playlist; longer ones say so. */
export const MAX_PLAYLIST_VIDEOS = 500;
// Invidious's pages hold about 200 videos and overlap (page 2 starts at 50, page 5 ends near 550)
const MORE_PAGES = [2, 3, 4, 5];

const pageSchema = z.object({
  title: z.string(),
  author: z.string(),
  videoCount: z.number(),
  videos: z.array(
    z.object({
      videoId: z.string(),
      title: z.string(),
      author: z.string(),
      index: z.number(),
      lengthSeconds: z.number(),
      liveNow: z.boolean(),
    }),
  ),
});

const fetchPage = async (id: string, page: number) => {
  const res = await invidious(`api/v1/playlists/${id}?page=${String(page)}`, {
    next: { revalidate: 3600 },
  }).catch(() => null);
  return pageSchema.safeParse(res?.ok ? await res.json().catch(() => null) : null).data;
};

/**
 * The Playlist from Invidious, cached for an hour. Deleted and private videos (no length) and
 * live streams are left out, but stay in `listed`: every video it lists by id, which a Kept List
 * keeps the copies of; null when it was not read whole (a page failed, or it is longer than
 * Music plays), as a video missing there has not left. A mix or an unknown playlist fails.
 */
export const getPlaylist = async (
  id: string,
): Promise<{ ok: true; playlist: Playlist; listed: string[] | null } | { ok: false }> => {
  if (!playlistIdParam.safeParse(id).success) return { ok: false };
  const first = await fetchPage(id, 1);
  if (!first) return { ok: false };
  const rest =
    first.videoCount > first.videos.length
      ? await Promise.all(MORE_PAGES.map((page) => fetchPage(id, page)))
      : [];
  const byIndex = new Map(
    [first, ...rest].flatMap((page) => page?.videos ?? []).map((video) => [video.index, video]),
  );
  const all = [...byIndex.values()].filter((video) => video.index < MAX_PLAYLIST_VIDEOS);
  const videos: PlaylistVideo[] = all
    .filter((video) => video.lengthSeconds > 0 && !video.liveNow)
    .sort((a, b) => a.index - b.index)
    .map(({ videoId, title, author, lengthSeconds }) => ({
      videoId,
      title,
      author,
      lengthSeconds,
    }));
  const { title, author, videoCount } = first;
  return {
    ok: true,
    playlist: { playlistId: id, title, author, videoCount, videos },
    listed:
      rest.every(Boolean) && videoCount <= MAX_PLAYLIST_VIDEOS
        ? all.map((video) => video.videoId)
        : null,
  };
};

/**
 * How many videos YouTube lists in the Playlist, null when it no longer loads; its first page
 * shares the hour-long cache with getPlaylist.
 */
export const playlistVideoCount = async (id: string) =>
  playlistIdParam.safeParse(id).success ? ((await fetchPage(id, 1))?.videoCount ?? null) : null;
