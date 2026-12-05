import { getVideo } from "@/features/music/server/invidious";
import { getPlaybackList } from "@/features/music/server/playback-list";
import { getSkipSegments } from "@/features/music/server/sponsorblock";
import type { NowPlayingData } from "@/features/music/types/now-playing";

type User = { id: string; skipCategories: readonly string[] };

/**
 * What Now Playing needs to play a video for the user: the video, its Skip Segments and the
 * list it is played from (null for none). A video that cannot play still brings its list, so
 * Autoplay can go on to the next one.
 */
export const getNowPlaying = async (
  videoId: string,
  listId: string | null,
  user: User,
): Promise<NowPlayingData> => {
  const [result, segments, list] = await Promise.all([
    getVideo(videoId),
    getSkipSegments(videoId, user.skipCategories),
    getPlaybackList(listId ?? undefined, user.id),
  ]);
  return result.ok
    ? { ok: true, video: result.video, segments, list }
    : { ok: false, reason: result.reason, videoId, list };
};
