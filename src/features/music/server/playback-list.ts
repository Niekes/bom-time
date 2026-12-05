import { getPlaylist } from "@/features/music/server/playlist";
import { listUnwatched } from "@/features/music/server/watch-later";
import type { PlaybackList } from "@/features/music/types/playlist";
import { WATCH_LATER_LIST } from "@/features/music/utils/paths";

/**
 * The list the watch page plays a video from, by its ?list=: WL for the user's Watch Later,
 * without the videos the user already watched, or a Playlist. Null for none, or one that cannot be loaded: the video then plays alone.
 */
export const getPlaybackList = async (
  list: unknown,
  userId: string | undefined,
): Promise<PlaybackList | null> => {
  if (list === WATCH_LATER_LIST) {
    if (!userId) return null;
    const entries = await listUnwatched(userId);
    const videos = entries.map(({ videoId, title, lengthSeconds }) => ({
      videoId,
      title,
      lengthSeconds,
    }));
    return { id: WATCH_LATER_LIST, title: null, videos, shuffles: false };
  }
  if (typeof list !== "string") return null;
  const result = await getPlaylist(list);
  if (!result.ok) return null;
  const { title, videos } = result.playlist;
  return { id: list, title, videos, shuffles: true };
};
