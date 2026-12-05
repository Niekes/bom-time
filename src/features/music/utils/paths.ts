import { ROUTES } from "@/const/routes";

/** A video's thumbnail on the stream proxy (ADR 0006): 320x180, or 480x360 with black bars. */
export const videoThumbnail = (videoId: string, size: "mqdefault" | "hqdefault" = "mqdefault") =>
  `${ROUTES.musicStream}/vi/${videoId}/${size}.jpg`;

/** The list id that plays Watch Later, as on YouTube. */
export const WATCH_LATER_LIST = "WL";

/** The watch page of a video, played as part of a list (a Playlist id, or WL for Watch Later). */
export const watchPath = (videoId: string, list?: string | null) =>
  `${ROUTES.musicWatch}/${videoId}${list ? `?${new URLSearchParams({ list })}` : ""}`;
