const pad = (n: number) => String(n).padStart(2, "0");

/** A video's length as a clock: 3:07, or 1:02:05 from an hour on. */
export const formatDuration = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const parts = h > 0 ? [String(h), pad(m)] : [String(m)];
  return [...parts, pad(seconds % 60)].join(":");
};
