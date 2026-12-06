import { ROUTES } from "@/const/routes";
import type { DownloadKind } from "@/features/music/api/download-input";
import type { ProgressInput } from "@/features/music/api/progress-input";
import type { DownloadInfo } from "@/features/music/types/download";
import type { PlayingData } from "@/features/music/types/playing";
import type { HistoryEntry } from "@/features/music/types/progress";
import type { Saved } from "@/features/music/utils/progress";
import { fetchJson, fetchSameOrigin } from "@/lib/fetch-json";

const url = (videoId: string) => `${ROUTES.musicProgressApi}/${videoId}`;

/** The user's Progress, newest first. */
export const fetchHistory = () => fetchJson<HistoryEntry[]>(ROUTES.musicProgressApi);

/** Deletes the user's Progress for one video. */
export const deleteProgress = (videoId: string) => fetchJson(url(videoId), { method: "DELETE" });

/** The user's saved position in the video, or null when there is none or it cannot be loaded. */
export const fetchSavedProgress = (videoId: string) =>
  fetchJson<Saved | null>(url(videoId)).catch(() => null);

/**
 * Saves the user's position; keepalive, so it survives the page closing. "later" when it did
 * not arrive (no network, nobody signed in), so it can be kept; "refused" when the server said no.
 */
export const putProgress = (videoId: string, body: ProgressInput) =>
  fetchJson(url(videoId), {
    method: "PUT",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then(
    () => "saved" as const,
    (error: unknown) => {
      const { status } = error as { status?: number };
      return status === undefined || status === 401 ? ("later" as const) : ("refused" as const);
    },
  );

// The watch page's other per-video fetchers live here too: one importer of fetch-json fewer (fallow's coupling cap)
/** The video's Downloads: size, quality and how far each is. */
export const fetchDownloads = (videoId: string) =>
  fetchJson<DownloadInfo>(`${ROUTES.musicDownloadApi}/${videoId}`);

/** Starts building a Download on the server. */
export const startDownload = (videoId: string, kind: DownloadKind) =>
  fetchJson(`${ROUTES.musicDownloadApi}/${videoId}/${kind}`, { method: "PUT" });

/** What Playing needs to play the video, from the list (a Playlist id or WL) if any. */
export const fetchPlaying = (videoId: string, list: string | null) =>
  fetchJson<PlayingData>(
    `${ROUTES.musicPlayingApi}/${videoId}${list ? `?${new URLSearchParams({ list })}` : ""}`,
  );

/** Up to `length` bytes of a built Download from `from` on; If-Range: only while it is `etag`. */
export const fetchDownloadPart = (
  videoId: string,
  kind: DownloadKind,
  { from, length, etag }: { from: number; length: number; etag: string | null },
  signal: AbortSignal,
) =>
  fetchSameOrigin(`${ROUTES.musicDownloadApi}/${videoId}/${kind}`, {
    signal,
    headers: {
      range: `bytes=${String(from)}-${String(from + length - 1)}`,
      ...(etag ? { "if-range": etag } : {}),
    },
  });
