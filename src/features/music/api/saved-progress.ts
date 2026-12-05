import { ROUTES } from "@/const/routes";
import type { ProgressInput } from "@/features/music/api/progress-input";
import type { HistoryEntry } from "@/features/music/types/progress";
import type { Saved } from "@/features/music/utils/progress";
import { fetchJson } from "@/lib/fetch-json";

const url = (videoId: string) => `${ROUTES.musicProgressApi}/${videoId}`;

/** The user's Progress, newest first. */
export const fetchHistory = () => fetchJson<HistoryEntry[]>(ROUTES.musicProgressApi);

/** Deletes the user's Progress for one video. */
export const deleteProgress = (videoId: string) => fetchJson(url(videoId), { method: "DELETE" });

/** The user's saved position in the video, or null when there is none or it cannot be loaded. */
export const fetchSavedProgress = (videoId: string) =>
  fetchJson<Saved | null>(url(videoId)).catch(() => null);

/** Saves the user's position; keepalive, so it survives the page closing. Failures are dropped. */
export const putProgress = (videoId: string, body: ProgressInput) =>
  fetchJson(url(videoId), {
    method: "PUT",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => undefined);
