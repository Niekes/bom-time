/** The Skip Segment kinds Music asks SponsorBlock for (glossary: Skip Segment). */
export const SKIP_CATEGORIES = ["sponsor", "selfpromo", "interaction", "intro", "outro"] as const;

/** A part of a video to skip, in seconds; id is SponsorBlock's UUID. */
export type SkipSegment = {
  id: string;
  category: (typeof SKIP_CATEGORIES)[number];
  start: number;
  end: number;
};
