/** A video in search results; thumbnail is a path on the stream proxy. */
export type SearchVideo = {
  type: "video";
  videoId: string;
  title: string;
  author: string;
  lengthSeconds: number;
  published: number;
  thumbnail: string;
  /** How much the user has seen, 0 to 1, if they started it */
  progress?: number;
};

/** A channel in search results; thumbnail is a path on the stream proxy, if it has one. */
export type SearchChannel = {
  type: "channel";
  channelId: string;
  name: string;
  subCount: number;
  thumbnail: string | null;
};

export type SearchItem = SearchVideo | SearchChannel;

/** One page of results, and the page that follows it, if any. */
export type SearchPage = { items: SearchItem[]; next: number | null };
