/** Whether a video or sound plays anywhere on the page (also hidden, in picture-in-picture). */
export const mediaPlaying = () =>
  [...document.querySelectorAll<HTMLMediaElement>("video, audio")].some((media) => !media.paused);
