/** A video in a Playlist; its thumbnail comes from the stream proxy by id. */
export type PlaylistVideo = {
  videoId: string;
  title: string;
  /** The video's own channel, which in a Playlist need not be its owner */
  author: string;
  lengthSeconds: number;
};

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
 * The list a video is played from, which Autoplay moves through: a Playlist, Saved Videos
 * (id WL), the Feed (id FEED) or a Channel's newest videos (its id). Shuffle applies to Playlists only.
 */
export type PlaybackList = {
  id: string;
  /** The Playlist's title or Channel's name; null for Saved Videos and the Feed, which the page names in the user's language */
  title: string | null;
  videos: PlaylistVideo[];
  shuffles: boolean;
};
