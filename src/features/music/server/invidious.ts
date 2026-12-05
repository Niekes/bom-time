import { z } from "zod";

import { ROUTES } from "@/const/routes";
import type { Video } from "@/features/music/types/video";
import { VIDEO_ID, VIDEO_ID_ONLY } from "@/features/music/utils/links";
import { env } from "@/lib/env";

// The one way to Invidious: the host is INVIDIOUS_URL from the environment, and every caller
// builds the path from fixed prefixes and checked ids, so a browser cannot pick the destination
export const invidious = (pathAndQuery: string, init: RequestInit) =>
  fetch(`${env.INVIDIOUS_URL}/${pathAndQuery}`, init);

const videoSchema = z.object({
  videoId: z.string(),
  title: z.string(),
  description: z.string(),
  author: z.string(),
  authorId: z.string(),
  published: z.number(),
  viewCount: z.number(),
  captions: z
    .array(z.object({ label: z.string(), language_code: z.string() }))
    .transform((list) => list.map((c) => ({ label: c.label, languageCode: c.language_code }))),
});

/** Why a video cannot be shown; each one but notFound has a message under music.* */
type VideoFailure = "notFound" | "unavailable" | "upstream";

export type VideoResult = { ok: true; video: Video } | { ok: false; reason: VideoFailure };

const fail = (reason: VideoFailure) => ({ ok: false, reason }) as const;

// Invidious answers a video YouTube refuses with 500 and { error }. It uses the same shape when
// its companion fails (not started, no PO token), and that error names the companion: a backend
// failure, not the video. Anything without an error message is the backend failing too.
const failureOf = (body: unknown) => {
  const error = (body as { error?: unknown } | null)?.error;
  return typeof error === "string" && !/companion/i.test(error)
    ? fail("unavailable")
    : fail("upstream");
};

/** The video's metadata from Invidious, cached for an hour; error statuses are not cached. */
export const getVideo = async (id: string): Promise<VideoResult> => {
  if (!VIDEO_ID_ONLY.test(id)) return fail("notFound");
  const fields = Object.keys(videoSchema.shape).join(",");
  const res = await invidious(`api/v1/videos/${id}?fields=${fields}`, {
    next: { revalidate: 3600 },
  }).catch(() => null);
  if (!res) return fail("upstream");
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) return failureOf(body);
  const parsed = videoSchema.safeParse(body);
  return parsed.success ? { ok: true, video: parsed.data } : fail("unavailable");
};

const MANIFEST = new RegExp(`^api/manifest/dash/id/${VIDEO_ID}$`);
// Video byte ranges and caption tracks, with the browser's query (signed stream params, caption
// label). Captions come from the companion: Invidious's own endpoint gets YouTube's bot check.
const PASSTHROUGH = new RegExp(`^companion/(videoplayback|api/v1/captions/${VIDEO_ID})$`);
/** A path on YouTube's image host (yt3.ggpht.com), which Invidious serves under /ggpht. */
export const GGPHT_PATH = "(?:ytc/)?[\\w=-]+";
// Thumbnails: a video's, and a channel's avatar (search results)
const IMAGE = new RegExp(`^(vi/${VIDEO_ID}/mqdefault\\.jpg|ggpht/${GGPHT_PATH})$`);
const PASSED_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "cache-control",
];

/**
 * Forwards a DASH manifest, a video byte range, a caption track or a thumbnail to Invidious and streams the answer
 * back (ADR 0006). Any other path is 404, so the browser reaches nothing else.
 */
export const streamFromInvidious = async (path: string, request: Request) => {
  const isManifest = MANIFEST.test(path);
  if (!isManifest && !PASSTHROUGH.test(path) && !IMAGE.test(path)) {
    return new Response(null, { status: 404 });
  }

  const search = isManifest ? "?local=true" : new URL(request.url).search;
  const range = request.headers.get("range");
  const res = await invidious(`${path}${search}`, {
    headers: range ? { range } : {},
    signal: request.signal,
  }).catch(() => null);
  // Invidious unreachable, or the browser cancelled (shaka does when seeking)
  if (!res) return new Response(null, { status: 502 });

  if (isManifest) {
    // An error page is not a manifest; shaka reports the status
    if (!res.ok) return new Response(null, { status: res.status });
    const manifest = await res.text();
    return new Response(
      manifest.replaceAll("<BaseURL>/companion/", `<BaseURL>${ROUTES.musicStream}/companion/`),
      { status: res.status, headers: { "content-type": "application/dash+xml" } },
    );
  }
  const headers = new Headers();
  for (const name of PASSED_HEADERS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: res.status, headers });
};
