import type { SkipSegment } from "@/features/music/types/skip";

const MIN_JUMP = 0.5;

/**
 * Where to seek so the time leaves every Skip Segment it is in, or null to keep playing. Adjacent
 * and overlapping segments are skipped in one jump; segments in `kept` (jumped back into) play.
 */
export const skipTarget = (
  time: number,
  segments: SkipSegment[],
  kept: ReadonlySet<string>,
  duration = Infinity,
) => {
  const active = segments.filter((s) => !kept.has(s.id));
  const inside = (t: number) => active.find((s) => s.start <= t && t < s.end);
  const segment = inside(time);
  if (!segment) return null;
  let to = segment.end;
  for (let next = inside(to); next; next = inside(to)) to = next.end;
  to = Math.min(to, duration);
  // Already (about) there: a seek may land just short of the end, and seeking again would fire
  // seeked and seek forever
  return to - time > MIN_JUMP ? { segment, to } : null;
};
