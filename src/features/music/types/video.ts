/** A YouTube video as Music shows it, trimmed from Invidious's answer. */
export type Video = {
  videoId: string;
  title: string;
  description: string;
  author: string;
  authorId: string;
  /** Unix seconds */
  published: number;
  viewCount: number;
  captions: Caption[];
};

/** A subtitle track of a video; its WebVTT comes through the stream proxy by label. */
export type Caption = { label: string; languageCode: string };
