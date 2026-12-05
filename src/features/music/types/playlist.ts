/** A video in a Playlist; its thumbnail comes from the stream proxy by id. */
export type PlaylistVideo = { videoId: string; title: string; lengthSeconds: number };

/** A YouTube Playlist (glossary) as Music plays it: only videos that can play, in order. */
export type Playlist = {
  playlistId: string;
  title: string;
  author: string;
  /** How many videos YouTube counts, including ones Music leaves out */
  videoCount: number;
  videos: PlaylistVideo[];
};

/**
 * The list a video is played from, which Autoplay moves through: a Playlist, or Watch Later
 * (id WL). Shuffle applies to Playlists only.
 */
export type PlaybackList = {
  id: string;
  /** The Playlist's title; null for Watch Later, which the page names in the user's language */
  title: string | null;
  videos: PlaylistVideo[];
  shuffles: boolean;
};
