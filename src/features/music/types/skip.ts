import type { SkipCategory } from "@/const/skip-categories";

/** A part of a video to skip, in seconds; id is SponsorBlock's UUID. */
export type SkipSegment = { id: string; category: SkipCategory; start: number; end: number };
