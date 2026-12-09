import { CHANNEL_ID_ONLY } from "@/features/music/api/channel-input";
import { SAVED_VIDEOS_LIST } from "@/features/music/api/saved-videos-input";
import { getChannelVideos } from "@/features/music/server/channel";
import { getPlaylist } from "@/features/music/server/playlist";
import { listSavedVideos } from "@/features/music/server/saved-videos";
import type { PlaybackList, PlaylistVideo } from "@/features/music/types/playlist";

const toVideo = ({ videoId, title, author, lengthSeconds }: PlaylistVideo) => ({
  videoId,
  title,
  author,
  lengthSeconds,
});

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
 * The list the watch page plays a video from, by its ?list=: WL for the user's Favourites (played
 * like a Playlist), a channel id for the Channel's newest videos, or a Playlist. Null for none, or one that cannot be loaded: the
 * video then plays alone.
 */
export const getPlaybackList = async (
  list: unknown,
  userId: string | undefined,
  current?: string,
): Promise<PlaybackList | null> => {
  if (list === SAVED_VIDEOS_LIST) {
    if (!userId) return null;
    const entries = await listSavedVideos(userId);
    return { id: SAVED_VIDEOS_LIST, title: null, videos: entries.map(toVideo), shuffles: true };
  }
  if (typeof list !== "string") return null;
  if (CHANNEL_ID_ONLY.test(list)) return channelList(list, current);
  const result = await getPlaylist(list);
  if (!result.ok) return null;
  const { title, videos } = result.playlist;
  return { id: list, title, videos, shuffles: true };
};
