import { ROUTES } from "@/const/routes";
import { VIDEO_ID } from "@/features/music/utils/links";

/** A video's thumbnail on the stream proxy (ADR 0006). */
export const videoThumbnail = (videoId: string) =>
  `${ROUTES.musicStream}/vi/${videoId}/mqdefault.jpg`;

/** The list id that plays Watch Later, as on YouTube. */
export const WATCH_LATER_LIST = "WL";

/** The watch page of a video, played as part of a list (a Playlist id, or WL for Watch Later). */
export const watchPath = (videoId: string, list?: string | null) =>
  `${ROUTES.musicWatch}/${videoId}${list ? `?${new URLSearchParams({ list })}` : ""}`;

const WATCH = new RegExp(`^${ROUTES.musicWatch}/(${VIDEO_ID})$`);

/** The video and list a watch page link plays (see watchPath), or null for any other link. */
export const watchTarget = (url: URL) => {
  const videoId = WATCH.exec(url.pathname)?.[1];
  return videoId ? { videoId, list: url.searchParams.get("list") } : null;
};
