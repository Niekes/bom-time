import type { SearchVideo } from "@/features/music/types/search";

const DAY = 24 * 3600;
export const FEED_DAYS = 30;
/** The list id that plays the user's Feed. */
export const FEED_LIST = "FEED";
const FEED_SIZE = 100;

/** The Feed from each channel's latest videos: the last 30 days, newest first, at most 100. */
export const mergeFeed = (channels: SearchVideo[][], now = Date.now() / 1000) => {
  const since = now - FEED_DAYS * DAY;
  const videos = new Map(
    channels.flat().flatMap((video) => (video.published >= since ? [[video.videoId, video]] : [])),
  );
  return [...videos.values()].sort((a, b) => b.published - a.published).slice(0, FEED_SIZE);
};
