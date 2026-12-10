import { ROUTES } from "@/const/routes";
import { invidious, youtube } from "@/features/music/server/invidious";
import { GGPHT_PATH, VIDEO_ID } from "@/features/music/utils/links";

// A stream's byte range, straight from YouTube's video servers and no other host (ADR 0024)
const YOUTUBE_HOST = "[a-z0-9-]+\\.googlevideo\\.com";
const STREAM = new RegExp(`^googlevideo/(${YOUTUBE_HOST})/videoplayback$`);
const STREAM_ADDRESS = new RegExp(`^https://(${YOUTUBE_HOST})/videoplayback(\\?.*)$`);
// Thumbnails: a video's, and a channel's avatar (search results)
const IMAGE = new RegExp(`^(vi/${VIDEO_ID}/(?:mq|hq)default\\.jpg|ggpht/${GGPHT_PATH})$`);
const PASSED_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "cache-control",
];

/** A YouTube stream address as a path on this proxy; null for any other host (ADR 0024). */
export const viaProxy = (url: string) => {
  const match = STREAM_ADDRESS.exec(url);
  return match
    ? `${ROUTES.musicStream}/googlevideo/${String(match[1])}/videoplayback${String(match[2])}`
    : null;
};

/** A stream's byte range from YouTube; a failure goes to the server log, so a stalled song can be traced. */
const fromYoutube = async (
  host: string,
  search: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => {
  const res = await youtube(`https://${host}/videoplayback${search}`, init).catch(() => null);
  // Host and status only: the query carries YouTube's signed parameters. A cancel is no failure.
  if (!init.signal.aborted && (!res || res.status >= 400))
    console.error("YouTube stream failed", host, res?.status ?? "unreachable");
  return res;
};

/**
 * Forwards a thumbnail to Invidious, or a sound stream's byte range to YouTube, and streams the
 * answer back (ADR 0006, ADR 0024, ADR 0028). Any other path is 404, so the browser reaches nothing
 * else.
 */
export const streamFromInvidious = async (path: string, request: Request) => {
  const youtubeHost = STREAM.exec(path)?.[1];
  if (!youtubeHost && !IMAGE.test(path)) return new Response(null, { status: 404 });

  const search = new URL(request.url).search;
  const range = request.headers.get("range");
  const init = { headers: range ? { range } : {}, signal: request.signal };
  const res = await (youtubeHost
    ? fromYoutube(youtubeHost, search, init)
    : invidious(`${path}${search}`, init).catch(() => null));
  // Invidious or YouTube unreachable, or the browser cancelled (a skip to another video)
  if (!res) return new Response(null, { status: 502 });

  const headers = new Headers();
  for (const name of PASSED_HEADERS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: res.status, headers });
};
