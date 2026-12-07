import { ROUTES } from "@/const/routes";

/** A video's thumbnail on the stream proxy (ADR 0006): 320x180, or 480x360 with black bars. */
export const videoThumbnail = (videoId: string, size: "mqdefault" | "hqdefault" = "mqdefault") =>
  `${ROUTES.musicStream}/vi/${videoId}/${size}.jpg`;

/** A video's Cover on the app (docs/adr/0022); 404 while it has none. */
export const videoCover = (videoId: string) => `${ROUTES.musicCoverApi}/${videoId}`;

/** The list id that plays Saved Videos, as on YouTube. */
export const SAVED_VIDEOS_LIST = "WL";

/** The watch page of a video, played as part of a list (a Playlist or channel id, WL or FEED). */
export const watchPath = (videoId: string, list?: string | null) =>
  `${ROUTES.musicWatch}/${videoId}${list ? `?${new URLSearchParams({ list })}` : ""}`;

// Any id: the API checks it, and the app only links to real ones
const WATCH = new RegExp(`^${ROUTES.musicWatch}/([^/]+)$`);

/** The video and list a watch page link plays (see watchPath), or null for any other link. */
export const watchTarget = (url: URL) => {
  const videoId = WATCH.exec(url.pathname)?.[1];
  return videoId ? { videoId, list: url.searchParams.get("list") } : null;
};
