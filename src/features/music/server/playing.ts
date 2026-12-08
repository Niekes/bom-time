import { getVideo, knownToYoutube } from "@/features/music/server/invidious";
import { getPlaybackList } from "@/features/music/server/playback-list";
import { getSkipSegments } from "@/features/music/server/sponsorblock";
import type { PlayingData } from "@/features/music/types/playing";

type User = { id: string; skipCategories: readonly string[] };

type Failure = (PlayingData & { ok: false })["reason"];

/**
 * Invidious calls a removed video and one YouTube refuses for a while (bot protection) the same:
 * unavailable. YouTube's oEmbed still knows the second, so it is only blocked for now.
 * shortcut: a video blocked in the home exit's region counts as blocked for now too; fine while
 * the message only says "for now" and Autoplay goes on past it.
 */
const whyUnplayable = async (videoId: string, reason: Failure): Promise<Failure> => {
  if (reason !== "unavailable" || !(await knownToYoutube(videoId))) return reason;
  console.error("YouTube refuses a video for now", videoId);
  return "blocked";
};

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
    : { ok: false, reason: await whyUnplayable(videoId, result.reason), videoId, list };
};
