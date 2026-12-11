import { ROUTES } from "@/const/routes";
import type { ProgressInput } from "@/features/music/api/progress-input";
import type { DownloadInfo } from "@/features/music/types/download";
import type { PlayingData } from "@/features/music/types/playing";
import type { HistoryEntry } from "@/features/music/types/progress";
import { fetchJson, fetchSameOrigin } from "@/lib/fetch-json";

const url = (videoId: string) => `${ROUTES.musicProgressApi}/${videoId}`;

/** The user's Progress, newest first. */
export const fetchHistory = () => fetchJson<HistoryEntry[]>(ROUTES.musicProgressApi);

/** Deletes the user's Progress for one video. */
export const deleteProgress = (videoId: string) => fetchJson(url(videoId), { method: "DELETE" });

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
/** Where the video's sound Local Copy comes from: its stream's size and address (ADR 0027). */
export const fetchDownloads = (videoId: string, signal?: AbortSignal) =>
  fetchJson<DownloadInfo>(`${ROUTES.musicDownloadApi}/${videoId}`, { signal: signal ?? null });

/** What Playing needs to play the video, from the list (a Playlist id or WL) if any. */
export const fetchPlaying = (videoId: string, list: string | null) =>
  fetchJson<PlayingData>(
    `${ROUTES.musicPlayingApi}/${videoId}${list ? `?${new URLSearchParams({ list })}` : ""}`,
  );

// A piece of a stream: a song comes in one, and a lost connection costs at most one
const PIECE = 8_000_000;

/** Up to one piece of a stream on the app's stream route, from `from` on. */
export const fetchStreamPart = (url: string, from: number, signal: AbortSignal) =>
  fetchSameOrigin(url, {
    signal,
    headers: { range: `bytes=${String(from)}-${String(from + PIECE - 1)}` },
  });
