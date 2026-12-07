import { z } from "zod";

import { getVideo, invidious } from "@/features/music/server/invidious";
import { getPlaybackList } from "@/features/music/server/playback-list";
import { getSkipSegments } from "@/features/music/server/sponsorblock";
import type { PlayingData } from "@/features/music/types/playing";

type User = { id: string; skipCategories: readonly string[] };

/**
 * What Playing needs to play a video for the user: the video, its Skip Segments and the
 * list it is played from (null for none). A video that cannot play still brings its list, so
 * Autoplay can go on to the next one.
 */
export const getPlaying = async (
  videoId: string,
  listId: string | null,
  user: User,
): Promise<PlayingData> => {
  const [result, segments, list] = await Promise.all([
    getVideo(videoId),
    getSkipSegments(videoId, user.skipCategories),
    getPlaybackList(listId ?? undefined, user.id, videoId),
  ]);
  return result.ok
    ? { ok: true, video: result.video, segments, list }
    : { ok: false, reason: result.reason, videoId, list };
};

/** A song as YouTube names it. */
export type Song = { song: string; artist: string; album: string };

const songSchema = z.object({
  musicTracks: z
    .array(z.object({ song: z.string(), artist: z.string(), album: z.string() }))
    .default([]),
});

/**
 * The one song the Playing video plays, as YouTube's music section names it, for its Cover
 * (server/cover.ts); null for no music section or several songs (a mix). Throws while Invidious is down.
 */
export const getSong = async (videoId: string): Promise<Song | null> => {
  const res = await invidious(`api/v1/videos/${videoId}?fields=musicTracks`, {
    next: { revalidate: 3600 },
  }).catch(() => null);
  if (!res?.ok) throw new Error("Invidious is down");
  const [only, ...more] = songSchema.parse(await res.json()).musicTracks;
  return more.length === 0 ? (only ?? null) : null;
};
