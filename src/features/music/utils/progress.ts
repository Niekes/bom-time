/** From this share of a video on, it counts as watched and starts over (glossary: Progress). */
const WATCHED = 0.95;

/** A saved position in a video, in seconds. */
export type Saved = { position: number; duration: number };

/** Whether the user has seen the video to the end (it then leaves their Watch Later). */
export const isWatched = ({ position, duration }: Saved) => position >= WATCHED * duration;

/** Where a video starts: the saved position, or 0 when there is none or it was watched. */
export const resumeAt = (saved: Saved | null) => (!saved || isWatched(saved) ? 0 : saved.position);

/** How much of the video the user has seen, 0 to 1, for a card's progress bar. */
export const watchedShare = ({ position, duration }: Saved) =>
  duration > 0 ? Math.min(position / duration, 1) : 0;
