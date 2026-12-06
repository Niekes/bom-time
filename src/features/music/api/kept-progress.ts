import type { ProgressInput } from "@/features/music/api/progress-input";
import { putProgress } from "@/features/music/api/saved-progress";

// The folder in the app's private storage for Progress saved Offline: one file per video, by id
const KEPT_FOLDER = "offline-progress";

const folder = async () =>
  (await navigator.storage.getDirectory()).getDirectoryHandle(KEPT_FOLDER, { create: true });

/** Keeps Progress that did not reach the server on the phone, stamped with its time (glossary: Progress). */
export const keepProgress = async (videoId: string, progress: ProgressInput) => {
  const file = await (await folder()).getFileHandle(videoId, { create: true });
  const writable = await file.createWritable();
  await writable.write(JSON.stringify({ ...progress, at: Date.now() }));
  await writable.close();
};

/** The Progress kept on the phone for the video, or null. */
export const keptProgress = async (videoId: string) => {
  const file = await (await folder()).getFileHandle(videoId).catch(() => null);
  return file ? (JSON.parse(await (await file.getFile()).text()) as ProgressInput) : null;
};

/**
 * Hands the Progress kept Offline to the server, which keeps whichever is newer. What the
 * server refuses is dropped too; what does not arrive waits for the next try.
 */
export const sendKeptProgress = async () => {
  const dir = await folder();
  const videoIds: string[] = [];
  for await (const videoId of dir.keys()) videoIds.push(videoId);
  for (const videoId of videoIds) {
    const progress = await keptProgress(videoId);
    if (progress && (await putProgress(videoId, progress)) !== "later") {
      await dir.removeEntry(videoId);
    }
  }
};
