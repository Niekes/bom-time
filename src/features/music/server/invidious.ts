import { Agent, fetch as undiciFetch, ProxyAgent } from "undici";
import { z } from "zod";

import { ROUTES } from "@/const/routes";
import type { Video } from "@/features/music/types/video";
import { GGPHT_PATH, VIDEO_ID_ONLY } from "@/features/music/utils/links";
import { env } from "@/lib/env";

// The one way to Invidious: the host is INVIDIOUS_URL from the environment, and every caller
// builds the path from fixed prefixes and checked ids, so a browser cannot pick the destination
export const invidious = (pathAndQuery: string, init: RequestInit) =>
  fetch(`${env.INVIDIOUS_URL}/${pathAndQuery}`, init);

// One kept-alive connection for a video's ranges; the gaps between them are seconds, not undici's default 4 s
const youtubeAgent = env.YOUTUBE_PROXY
  ? new ProxyAgent({ uri: env.YOUTUBE_PROXY, keepAliveTimeout: 60_000 })
  : new Agent({ keepAliveTimeout: 60_000 });

/** A request to YouTube's video servers, through YOUTUBE_PROXY: a stream is signed for that IP (ADR 0024). */
export const youtube = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) =>
  // undici's Response is the platform's at runtime; only its stream typings differ
  undiciFetch(url, { ...init, dispatcher: youtubeAgent }) as unknown as Promise<Response>;

/** A stream's full URL on the companion, from its /videoplayback?… path (Downloads hand it to ffmpeg). */
export const companionUrl = (streamPath: string) => `${env.INVIDIOUS_URL}/companion${streamPath}`;

// Absolute or protocol-relative; channel pages use googleusercontent, which serves the same paths
const GGPHT = new RegExp(`^(?:https:)?//yt3\\.(?:ggpht|googleusercontent)\\.com/(${GGPHT_PATH})$`);

const thumbnailsSchema = z.array(z.object({ url: z.string(), width: z.number() }));

/** A channel's avatar as a stream-proxy path, so the browser never contacts Google; or null. */
export const avatarOf = (thumbnails: z.infer<typeof thumbnailsSchema>) => {
  const url = (thumbnails.find((thumbnail) => thumbnail.width >= 76) ?? thumbnails.at(-1))?.url;
  const path = url && GGPHT.exec(url)?.[1];
  return path ? `${ROUTES.musicStream}/ggpht/${path}` : null;
};

const videoSchema = z.object({
  videoId: z.string(),
  title: z.string(),
  description: z.string(),
  author: z.string(),
  authorId: z.string(),
  authorThumbnails: thumbnailsSchema.transform(avatarOf),
  lengthSeconds: z.number(),
  published: z.number(),
  viewCount: z.number(),
  captions: z
    .array(z.object({ label: z.string(), language_code: z.string() }))
    .transform((list) => list.map((c) => ({ label: c.label, languageCode: c.language_code }))),
});

/** Why a video cannot be shown; each one but notFound has a message under music.* */
type VideoFailure = "notFound" | "unavailable" | "blocked" | "upstream";

export type VideoResult = { ok: true; video: Video } | { ok: false; reason: VideoFailure };

const fail = (reason: VideoFailure) => ({ ok: false, reason }) as const;

/** Whether YouTube knows the video: its oEmbed answers for a public one, also while YouTube refuses Invidious. */
const knownToYoutube = (id: string) =>
  youtube(
    `https://www.youtube.com/oembed?${new URLSearchParams({ format: "json", url: `https://www.youtube.com/watch?v=${id}` })}`,
    { headers: {}, signal: AbortSignal.timeout(3000) },
  ).then(
    (res) => {
      // Only the status counts; an unread body would hold the kept-alive connection
      void res.body?.cancel();
      return res.ok;
    },
    () => false,
  );

// Invidious answers a video YouTube refuses with an error status and { error }, the same for a
// removed video and one refused for a while (bot protection); oEmbed tells them apart. It uses the
// same shape when its companion fails (not started, no PO token), and that error names the
// companion: a backend failure, not the video. Anything without an error message is the backend too.
const failureOf = async (id: string, body: unknown) => {
  const error = (body as { error?: unknown } | null)?.error;
  if (typeof error !== "string" || /companion/i.test(error)) return fail("upstream");
  if (!(await knownToYoutube(id))) return fail("unavailable");
  console.error("YouTube refuses a video for now", id);
  return fail("blocked");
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
  if (!res.ok) return failureOf(id, body);
  const parsed = videoSchema.safeParse(body);
  if (!parsed.success) return fail("unavailable");
  const { authorThumbnails, ...video } = parsed.data;
  return { ok: true, video: { ...video, authorThumbnail: authorThumbnails } };
};
