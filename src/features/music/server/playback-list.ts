import { CHANNEL_ID_ONLY } from "@/features/music/api/channel-input";
import { getChannelVideos } from "@/features/music/server/channel";
import { getFeed } from "@/features/music/server/feed";
import { getPlaylist } from "@/features/music/server/playlist";
import { listUnwatched, listWatched } from "@/features/music/server/watch-later";
import type { PlaybackList, PlaylistVideo } from "@/features/music/types/playlist";
import { FEED_LIST } from "@/features/music/utils/feed";
import { WATCH_LATER_LIST } from "@/features/music/utils/paths";

const toVideo = ({ videoId, title, lengthSeconds }: PlaylistVideo) => ({
  videoId,
  title,
  lengthSeconds,
});

/** The user's Feed without the videos they watched, but with the current one, so Autoplay goes on below it. */
const feedList = async (userId: string, current?: string): Promise<PlaybackList> => {
  const { items } = await getFeed(userId);
  const watched = await listWatched(
    userId,
    items.map((video) => video.videoId),
  );
  const videos = items.filter((video) => video.videoId === current || !watched.has(video.videoId));
  return { id: FEED_LIST, title: null, videos: videos.map(toVideo), shuffles: false };
};

// shortcut: only the channel's first page, so a video found with "load more" plays alone; follow the loaded pages if that bites
const channelList = async (channelId: string, current?: string): Promise<PlaybackList | null> => {
  const result = await getChannelVideos(channelId);
  if (!result.ok) return null;
  const { items } = result.page;
  const playing = items.find((video) => video.videoId === current);
  if (!playing) return null;
  return {
    id: channelId,
    title: playing.author,
    videos: items.map(toVideo),
    shuffles: false,
  };
};

/**
 * The list the watch page plays a video from, by its ?list=: WL for the user's Watch Later,
 * without the videos the user already watched, FEED for their Feed, a channel id for the
 * Channel's newest videos, or a Playlist. Null for none, or one that cannot be loaded: the
 * video then plays alone.
 */
export const getPlaybackList = async (
  list: unknown,
  userId: string | undefined,
  current?: string,
): Promise<PlaybackList | null> => {
  if (list === WATCH_LATER_LIST) {
    if (!userId) return null;
    const entries = await listUnwatched(userId);
    return { id: WATCH_LATER_LIST, title: null, videos: entries.map(toVideo), shuffles: false };
  }
  if (list === FEED_LIST) return userId ? feedList(userId, current) : null;
  if (typeof list !== "string") return null;
  if (CHANNEL_ID_ONLY.test(list)) return channelList(list, current);
  const result = await getPlaylist(list);
  if (!result.ok) return null;
  const { title, videos } = result.playlist;
  return { id: list, title, videos, shuffles: true };
};
