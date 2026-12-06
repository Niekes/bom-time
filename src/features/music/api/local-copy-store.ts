import type { DownloadKind } from "@/features/music/api/download-input";
import {
  fetchDownloadPart,
  fetchDownloads,
  startDownload,
} from "@/features/music/api/saved-progress";

/** What a Local Copy is of; kept next to it, so the list needs no server. */
export type LocalCopyMeta = {
  videoId: string;
  kind: DownloadKind;
  title: string;
  author: string;
  lengthSeconds: number;
};

/** A Local Copy: the bytes on the phone so far and, once the server said, its whole size. */
export type LocalCopy = LocalCopyMeta & { stored: number; size: number | null };

// The sidecar: the size and ETag of the server's file the bytes came from
type Entry = LocalCopyMeta & { size: number | null; etag: string | null };

/** How a transfer ended; a cancelled one throws instead. */
export type TransferResult = "done" | "no-space" | "failed";

// Each chunk is committed on its own: a lost connection costs at most one chunk
const CHUNK = 8_000_000;
const POLL_MS = 3000;
const ENTRY = ".json";
const DATA = ".data";

// The folder in the app's private storage that holds every Local Copy
const LOCAL_COPIES_FOLDER = "local-copies";

const folder = async () =>
  (await navigator.storage.getDirectory()).getDirectoryHandle(LOCAL_COPIES_FOLDER, {
    create: true,
  });

/** One Local Copy's name: its video and kind. */
export const localCopyKey = ({ videoId, kind }: Pick<LocalCopyMeta, "videoId" | "kind">) =>
  `${videoId}-${kind}`;
const nameOf = localCopyKey;

const readEntry = async (dir: FileSystemDirectoryHandle, name: string) =>
  JSON.parse(await (await (await dir.getFileHandle(name + ENTRY)).getFile()).text()) as Entry;

const writeEntry = async (dir: FileSystemDirectoryHandle, entry: Entry) => {
  const writable = await (
    await dir.getFileHandle(nameOf(entry) + ENTRY, { create: true })
  ).createWritable();
  await writable.write(JSON.stringify(entry));
  await writable.close();
};

const dataOf = (dir: FileSystemDirectoryHandle, name: string) =>
  dir.getFileHandle(name + DATA, { create: true });

/** Every Local Copy on this phone, finished or not. */
export const listLocalCopies = async (): Promise<LocalCopy[]> => {
  const dir = await folder();
  const copies: LocalCopy[] = [];
  for await (const name of dir.keys()) {
    if (!name.endsWith(ENTRY)) continue;
    const { size, etag: _etag, ...meta } = await readEntry(dir, name.slice(0, -ENTRY.length));
    // A piece being written can lock the file for a moment: then it counts as empty
    const stored = await (await dataOf(dir, nameOf(meta))).getFile().then(
      (file) => file.size,
      () => 0,
    );
    copies.push({ ...meta, stored, size });
  }
  return copies;
};

const finished = async (videoId: string, kind: DownloadKind) => {
  const dir = await folder();
  const name = nameOf({ videoId, kind });
  const { size } = await readEntry(dir, name);
  const file = await (await dataOf(dir, name)).getFile();
  return file.size === size ? file : null;
};

/**
 * The finished Local Copy to play: the picture one, or in Audio-only mode the sound one and
 * else the picture one's sound. null to stream.
 */
export const playableCopy = async (videoId: string, audioOnly: boolean) => {
  const order: DownloadKind[] = audioOnly ? ["audio", "video"] : ["video"];
  for (const kind of order) {
    const file = await finished(videoId, kind).catch(() => null);
    if (file) return { file, type: kind === "video" ? "video/mp4" : "audio/mp4" };
  }
  return null;
};

/** Deletes a Local Copy, finished or not. */
export const deleteLocalCopy = async (copy: Pick<LocalCopyMeta, "videoId" | "kind">) => {
  const dir = await folder();
  for (const suffix of [ENTRY, DATA]) {
    await dir.removeEntry(nameOf(copy) + suffix).catch(() => undefined);
  }
};

// Builds the file on the server (ADR 0009) and waits for it; false when it cannot be built
const built = async ({ videoId, kind }: LocalCopyMeta, signal: AbortSignal) => {
  await startDownload(videoId, kind);
  for (;;) {
    const state = (await fetchDownloads(videoId))[kind]?.state;
    if (state === "ready") return true;
    if (state !== "building") return false;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    signal.throwIfAborted();
  }
};

const fits = async (bytes: number) => {
  const { quota = 0, usage = 0 } = await navigator.storage.estimate();
  return bytes <= quota - usage;
};

// shortcut: one writer for the page, never ended; fine for a tab that copies now and then
let writer: Worker | null = null;

// Writes a piece through the worker (local-copy-worker.ts), which writes in place. A worker that
// fails (not loaded, killed) fails the write and is replaced on the next one
const writeAt = (name: string, position: number, data: Blob) =>
  new Promise<void>((resolve, reject) => {
    const current = (writer ??= new Worker(new URL("./local-copy-worker.ts", import.meta.url), {
      type: "module",
    }));
    const { port1, port2 } = new MessageChannel();
    const settle = (error: string | null) => {
      current.removeEventListener("error", crashed);
      port1.close();
      if (error === null) resolve();
      else reject(new Error(error));
    };
    const crashed = () => {
      writer = null;
      settle("The writer stopped");
    };
    current.addEventListener("error", crashed);
    port1.onmessage = ({ data: error }: MessageEvent<string | null>) => {
      settle(error);
    };
    current.postMessage({ folder: LOCAL_COPIES_FOLDER, name, position, data }, [port2]);
  });

type Context = {
  dir: FileSystemDirectoryHandle;
  data: FileSystemFileHandle;
  meta: LocalCopyMeta;
  signal: AbortSignal;
};

// Handles the server's answer to one chunk: the entry to go on with, or how the transfer ended
const handle = async (
  response: Response,
  entry: Entry,
  stored: number,
  { dir, meta, signal }: Context,
): Promise<Entry | Exclude<TransferResult, "done">> => {
  if (response.status === 404) return (await built(meta, signal)) ? entry : "failed";
  const etag = response.headers.get("etag");
  if (response.status === 200 && entry.etag) {
    // If-Range missed: the file was built anew, so the bytes so far belong to another file
    await response.body?.cancel();
    await writeAt(nameOf(meta) + DATA, 0, new Blob());
    const fresh = { ...entry, size: null, etag };
    await writeEntry(dir, fresh);
    return fresh;
  }
  if (response.status !== 206) return "failed";
  let next = entry;
  if (entry.size === null) {
    const size = Number(response.headers.get("content-range")?.split("/")[1]);
    if (!(await fits(size - stored))) return "no-space";
    next = { ...entry, size, etag };
    await writeEntry(dir, next);
  }
  await writeAt(nameOf(meta) + DATA, stored, await response.blob());
  return next;
};

/**
 * Copies the server's file into the phone in chunks, from where it stopped. A server file built
 * anew (another ETag) starts over; one gone after its day is built again.
 */
export const transfer = async (
  meta: LocalCopyMeta,
  onProgress: (stored: number, size: number | null) => void,
  signal: AbortSignal,
): Promise<TransferResult> => {
  const dir = await folder();
  const name = nameOf(meta);
  let entry = await readEntry(dir, name).catch((): Entry => ({ ...meta, size: null, etag: null }));
  await writeEntry(dir, entry);
  // Asks iOS to keep the files; for a home-screen app it agrees without a dialog
  void navigator.storage.persist();
  const context = { dir, data: await dataOf(dir, name), meta, signal };
  for (;;) {
    const stored = (await context.data.getFile()).size;
    onProgress(stored, entry.size);
    if (stored === entry.size) return "done";
    const response = await fetchDownloadPart(
      meta.videoId,
      meta.kind,
      { from: stored, length: CHUNK, etag: entry.etag },
      signal,
    );
    const next = await handle(response, entry, stored, context);
    if (typeof next === "string") return next;
    entry = next;
  }
};
