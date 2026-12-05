/** The Skip Segment kinds Music can skip (glossary: Skip Segment); each user picks theirs. */
export const SKIP_CATEGORIES = ["sponsor", "selfpromo", "interaction", "intro", "outro"] as const;

export type SkipCategory = (typeof SKIP_CATEGORIES)[number];
