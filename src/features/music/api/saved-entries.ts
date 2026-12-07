import { fetchJson } from "@/lib/fetch-json";

/** A collection the user saves things to (Saved Videos, Saved Playlists), newest first. */
export const fetchSaved = <T>(url: string) => fetchJson<T[]>(url);

/** Saves one entry with its snapshot (PUT), or removes it when the snapshot is null (DELETE). */
export const writeSaved = (url: string, snapshot: object | null) =>
  snapshot
    ? fetchJson(url, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(snapshot),
      })
    : fetchJson(url, { method: "DELETE" });
