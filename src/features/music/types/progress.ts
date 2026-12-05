/** One of the user's Progress entries, as their history lists it. */
export type HistoryEntry = {
  videoId: string;
  title: string;
  author: string;
  authorId: string;
  position: number;
  duration: number;
  /** ISO time it was last watched */
  watchedAt: string;
};
