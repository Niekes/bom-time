/** A YouTube video as Music shows it, trimmed from Invidious's answer. */
export type Video = {
  videoId: string;
  title: string;
  description: string;
  author: string;
  authorId: string;
  /** The channel's avatar on the stream proxy, if it has one */
  authorThumbnail: string | null;
  lengthSeconds: number;
  /** Unix seconds */
  published: number;
  viewCount: number;
};
