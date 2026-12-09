import { ROUTES } from "@/const/routes";
import { invidious, youtube } from "@/features/music/server/invidious";
import { GGPHT_PATH, VIDEO_ID } from "@/features/music/utils/links";

const MANIFEST = new RegExp(`^api/manifest/dash/id/${VIDEO_ID}$`);
// Caption tracks, with the browser's query (the label). They come from the companion:
// Invidious's own endpoint gets YouTube's bot check.
const PASSTHROUGH = new RegExp(`^companion/api/v1/captions/${VIDEO_ID}$`);
// A stream's byte range, straight from YouTube's video servers and no other host (ADR 0024)
const YOUTUBE_HOST = "[a-z0-9-]+\\.googlevideo\\.com";
const STREAM = new RegExp(`^googlevideo/(${YOUTUBE_HOST})/videoplayback$`);
const STREAM_URL = new RegExp(`<BaseURL>https://(${YOUTUBE_HOST})/videoplayback\\?`, "g");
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

/** Invidious's manifest with every stream address pointed at this proxy, so the browser never leaves the app. */
const manifestViaProxy = async (res: Response) => {
  // An error page is not a manifest; shaka reports the status
  if (!res.ok) return new Response(null, { status: res.status });
  const manifest = (await res.text()).replaceAll(
    STREAM_URL,
    `<BaseURL>${ROUTES.musicStream}/googlevideo/$1/videoplayback?`,
  );
  // A stream address left pointing elsewhere would send the browser to YouTube (ADR 0006)
  if (/<BaseURL>(?!\/)/.test(manifest)) return new Response(null, { status: 502 });
  return new Response(manifest, {
    status: res.status,
    headers: { "content-type": "application/dash+xml" },
  });
};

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
 * Forwards a DASH manifest, a caption track or a thumbnail to Invidious, or a stream's byte range to
 * YouTube, and streams the answer back (ADR 0006, ADR 0024). Any other path is 404, so the browser
 * reaches nothing else.
 */
export const streamFromInvidious = async (path: string, request: Request) => {
  const isManifest = MANIFEST.test(path);
  const youtubeHost = STREAM.exec(path)?.[1];
  if (!isManifest && !youtubeHost && !PASSTHROUGH.test(path) && !IMAGE.test(path)) {
    return new Response(null, { status: 404 });
  }

  const search = isManifest ? "" : new URL(request.url).search;
  const range = request.headers.get("range");
  const init = { headers: range ? { range } : {}, signal: request.signal };
  const res = await (youtubeHost
    ? fromYoutube(youtubeHost, search, init)
    : invidious(`${path}${search}`, init).catch(() => null));
  // Invidious or YouTube unreachable, or the browser cancelled (shaka does when seeking)
  if (!res) return new Response(null, { status: 502 });

  if (isManifest) return manifestViaProxy(res);
  const headers = new Headers();
  for (const name of PASSED_HEADERS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: res.status, headers });
};
