import { createHash } from "node:crypto";

import { z } from "zod";

import { SKIP_CATEGORIES } from "@/const/skip-categories";
import type { SkipSegment } from "@/features/music/types/skip";
import { VIDEO_ID_ONLY } from "@/features/music/utils/links";
import { env } from "@/lib/env";

const bucketSchema = z.array(
  z.object({
    videoID: z.string(),
    segments: z.array(
      z.object({
        UUID: z.string(),
        category: z.enum(SKIP_CATEGORIES),
        segment: z.tuple([z.number(), z.number()]),
      }),
    ),
  }),
);

/**
 * The video's Skip Segments of the kinds the user chose, from SponsorBlock, cached for an hour. It asks by hash prefix, so
 * SponsorBlock never learns the video; a miss (404) or any failure is an empty list, as a
 * SponsorBlock outage must never stop a video from playing.
 */
export const getSkipSegments = async (
  videoId: string,
  chosen: readonly string[],
): Promise<SkipSegment[]> => {
  const categories = SKIP_CATEGORIES.filter((kind) => chosen.includes(kind));
  if (!VIDEO_ID_ONLY.test(videoId) || categories.length === 0) return [];
  const prefix = createHash("sha256").update(videoId).digest("hex").slice(0, 4);
  const search = new URLSearchParams({
    actionType: "skip",
    categories: JSON.stringify(categories),
  });
  const res = await fetch(`${env.SPONSORBLOCK_URL}/api/skipSegments/${prefix}?${search}`, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(3000),
  }).catch(() => null);
  const parsed = bucketSchema.safeParse(res?.ok ? await res.json().catch(() => null) : null);
  if (!parsed.success) return [];
  return (parsed.data.find((video) => video.videoID === videoId)?.segments ?? []).map(
    ({ UUID, category, segment: [start, end] }) => ({ id: UUID, category, start, end }),
  );
};
