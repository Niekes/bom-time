/** A saved position in a video, in seconds. */
export type Saved = { position: number; duration: number };

/** How much of the video the user has seen, 0 to 1, for a card's progress bar. */
export const watchedShare = ({ position, duration }: Saved) =>
  duration > 0 ? Math.min(position / duration, 1) : 0;
