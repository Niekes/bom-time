import { z } from "zod";

import { failureOf, invidious } from "@/features/music/server/invidious";
import { viaProxy } from "@/features/music/server/stream";
import type { DownloadInfo } from "@/features/music/types/download";

const formatsSchema = z.object({
  adaptiveFormats: z.array(
    z.object({ type: z.string(), clen: z.string().optional(), url: z.string() }),
  ),
});

type Format = z.infer<typeof formatsSchema>["adaptiveFormats"][number];
type Sound = NonNullable<DownloadInfo["audio"]>;

// The biggest AAC sound stream of a known size on YouTube's video servers: AAC plays on every phone
const soundOf = (formats: Format[]) =>
  formats
    .filter((f) => f.type.startsWith('audio/mp4; codecs="mp4a'))
    .map((f) => ({ size: Number(f.clen ?? 0), url: viaProxy(f.url) }))
    .filter((f): f is Sound => f.size > 0 && f.url !== null)
    .toSorted((a, b) => b.size - a.size)[0] ?? null;

/**
 * Where a video's sound Local Copy comes from (ADR 0027): its AAC stream's size and its address on
 * the app's stream route, so the phone never leaves the app. The sound is null for a video without
 * one or that YouTube refuses; the answer is null when Invidious fails, to be tried again later.
 */
export const downloadInfo = async (id: string): Promise<DownloadInfo | null> => {
  // Stream addresses expire after hours; ten minutes spares Invidious a lookup per retry
  const res = await invidious(`api/v1/videos/${id}?fields=adaptiveFormats`, {
    next: { revalidate: 600 },
  }).catch(() => null);
  if (!res) return null;
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) return failureOf(body).reason === "unavailable" ? { audio: null } : null;
  const parsed = formatsSchema.safeParse(body);
  return { audio: parsed.success ? soundOf(parsed.data.adaptiveFormats) : null };
};
