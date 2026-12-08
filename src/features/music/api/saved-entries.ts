import type { Playlist } from "@/features/music/types/playlist";
import { fetchJson } from "@/lib/fetch-json";

/** A collection the user saves things to (Saved Videos, Saved Playlists), newest first. */
export const fetchSaved = <T>(url: string) => fetchJson<T[]>(url);

/** A Playlist for a Kept List: its playable videos, and every video it lists by id when read whole. */
export const fetchWholePlaylist = (url: string) =>
  fetchJson<{ playlist: Playlist; listed: string[] | null }>(url);

/** Sends a JSON body (or none) to the Library's API. */
const sendJson = (url: string, method: string, body?: object) =>
  fetchJson(url, {
    method,
    headers: { "content-type": "application/json" },
    ...(body && { body: JSON.stringify(body) }),
  });

/** Saves one entry with its snapshot (PUT), or removes it when the snapshot is null (DELETE). */
export const writeSaved = (url: string, snapshot: object | null) =>
  snapshot ? sendJson(url, "PUT", snapshot) : fetchJson(url, { method: "DELETE" });
