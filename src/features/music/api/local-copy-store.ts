import { ROUTES } from "@/const/routes";
import type { DownloadKind } from "@/features/music/api/download-input";
import {
  fetchDownloadPart,
  fetchDownloads,
  fetchPlaying,
  startDownload,
} from "@/features/music/api/saved-progress";
import type { PlayingData } from "@/features/music/types/playing";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";
import { LOCAL_LIST } from "@/features/music/utils/offline";

/**
 * What a Local Copy is of; kept next to it, so the list and Offline need no server. The channel
 * id (for Progress) and the Skip Segments come with the copy; copies from before they did lack them.
 */
export type LocalCopyMeta = {
  videoId: string;
  kind: DownloadKind;
  title: string;
  author: string;
  lengthSeconds: number;
  authorId?: string;
  segments?: SkipSegment[];
};

/** A Local Copy: the bytes on the phone so far and, once the server said, its whole size. */
export type LocalCopy = LocalCopyMeta & { stored: number; size: number | null };

// The sidecar: the size and ETag of the server's file the bytes came from
type Entry = LocalCopyMeta & { size: number | null; etag: string | null };

/**
 * How a transfer ended: "failed" may work later (no network), "unavailable" never will (the server
 * cannot build the video). A cancelled one throws instead.
 */
export type TransferResult = "done" | "no-space" | "failed" | "unavailable";

// Each chunk is committed on its own: a lost connection costs at most one chunk
const CHUNK = 8_000_000;
const POLL_MS = 3000;
const ENTRY = ".json";
const DATA = ".data";

// The folder in the app's private storage that holds every Local Copy
const LOCAL_COPIES_FOLDER = "local-copies";

// The thumbnails of Local Copies, which the service worker (utils/service-worker.ts) serves Offline
const THUMBNAILS = "thumbnails";
// The two sizes the app shows (utils/paths.ts videoThumbnail), written out: paths has fan-in enough
const thumbnailsOf = (videoId: string) =>
  ["mqdefault", "hqdefault"].map((size) => `${ROUTES.musicStream}/vi/${videoId}/${size}.jpg`);
// Kept with them, but on its own (keepCover)
const coverOf = (videoId: string) => `${ROUTES.musicCoverApi}/${videoId}`;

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
    // One unreadable entry hides only itself, not every copy
    const entry = await readEntry(dir, name.slice(0, -ENTRY.length)).catch(() => null);
    if (!entry) continue;
    const { size, etag: _etag, ...meta } = entry;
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
 * else the picture one's sound; Offline, the sound one when there is no picture one. null to stream.
 */
export const playableCopy = async (videoId: string, audioOnly: boolean) => {
  let order: DownloadKind[] = ["video"];
  if (audioOnly) order = ["audio", "video"];
  else if (!navigator.onLine) order = ["video", "audio"];
  for (const kind of order) {
    const file = await finished(videoId, kind).catch(() => null);
    if (file) return { file, type: kind === "video" ? "video/mp4" : "audio/mp4" };
  }
  return null;
};

/** The finished Local Copies, one per video (whatever its kinds), by title: the list Offline shows. */
export const localVideos = <C extends LocalCopy>(copies: C[]) =>
  [...new Map(copies.filter((c) => c.stored === c.size).map((c) => [c.videoId, c])).values()].sort(
    (a, b) => a.title.localeCompare(b.title),
  );

/**
 * Playing for a video with a finished Local Copy, from what is kept with it; null without one.
 * Played from LOCAL_LIST, Autoplay goes through the phone's Local Copies.
 */
export const localPlaying = async (
  videoId: string,
  listId: string | null,
): Promise<PlayingData | null> => {
  const videos = localVideos(await listLocalCopies());
  const copy = videos.find((c) => c.videoId === videoId);
  if (!copy) return null;
  const list: PlaybackList | null =
    listId === LOCAL_LIST ? { id: LOCAL_LIST, title: null, videos, shuffles: false } : null;
  return {
    ok: true,
    local: true,
    video: {
      videoId,
      title: copy.title,
      author: copy.author,
      authorId: copy.authorId ?? "",
      authorThumbnail: null,
      description: "",
      lengthSeconds: copy.lengthSeconds,
      published: 0,
      viewCount: 0,
      captions: [],
    },
    segments: copy.segments ?? [],
    list,
  };
};

// The Cache API is missing outside a secure context (and in tests); thumbnails are a nicety
const thumbnails = () =>
  typeof caches === "undefined" ? Promise.reject(new Error("No caches")) : caches.open(THUMBNAILS);

// Tried on every completion until kept: a lookup that failed when the copy was kept may work now,
// and a video without a Cover answers 404, which add refuses
const keepCover = (videoId: string) =>
  thumbnails()
    .then(async (cache) => (await cache.match(coverOf(videoId))) ?? cache.add(coverOf(videoId)))
    .catch(() => undefined);

/** Deletes a Local Copy, finished or not, and its video's thumbnails once no copy is left. */
export const deleteLocalCopy = async (copy: Pick<LocalCopyMeta, "videoId" | "kind">) => {
  const dir = await folder();
  for (const suffix of [ENTRY, DATA]) {
    await dir.removeEntry(nameOf(copy) + suffix).catch(() => undefined);
  }
  if ((await listLocalCopies()).some((c) => c.videoId === copy.videoId)) return;
  await thumbnails()
    .then((cache) =>
      Promise.all(
        [...thumbnailsOf(copy.videoId), coverOf(copy.videoId)].map((url) => cache.delete(url)),
      ),
    )
    .catch(() => undefined);
};

/**
 * Adds what Offline needs to a copy's entry: the channel id, the Skip Segments with the user's
 * choices now, and the thumbnails and Cover. Fails (to be tried again later) while the server is out of reach.
 */
const completed = async (entry: Entry): Promise<Entry> => {
  await keepCover(entry.videoId);
  if (entry.segments) return entry;
  const playing = await fetchPlaying(entry.videoId, null);
  await thumbnails()
    .then((cache) => cache.addAll(thumbnailsOf(entry.videoId)))
    .catch(() => undefined);
  return playing.ok
    ? { ...entry, authorId: playing.video.authorId, segments: playing.segments }
    : entry;
};

// Every entry (one per kind) with its folder, for the changes below
const entries = async () => {
  const dir = await folder();
  const found: { dir: FileSystemDirectoryHandle; entry: Entry }[] = [];
  for await (const name of dir.keys()) {
    const entry = name.endsWith(ENTRY)
      ? await readEntry(dir, name.slice(0, -ENTRY.length)).catch(() => null)
      : null;
    if (entry) found.push({ dir, entry });
  }
  return found;
};

/** Completes the copies kept before they came with their channel, Skip Segments and thumbnails. */
export const completeLocalCopies = async () => {
  for (const { dir, entry } of await entries()) {
    const next = await completed(entry).catch(() => entry);
    if (next !== entry) await writeEntry(dir, next);
  }
};

/** Writes an empty entry for each copy that has none, so a reload goes on with all of them. */
export const planLocalCopies = async (metas: LocalCopyMeta[]) => {
  const dir = await folder();
  for (const meta of metas) {
    const exists = await dir.getFileHandle(nameOf(meta) + ENTRY).then(
      () => true,
      () => false,
    );
    if (!exists) await writeEntry(dir, { ...meta, size: null, etag: null });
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

/**
 * Whether all these copies fit on the phone together, by the sizes the server reports; a size it
 * does not know counts as none, and each transfer still checks its own file.
 */
// shortcut: asks for every video's size at once, fine for a Playlist of a few hundred; batch the calls if one gets far longer
export const allFit = async (metas: LocalCopyMeta[]) => {
  const infos = await Promise.all(metas.map((meta) => fetchDownloads(meta.videoId)));
  return fits(
    infos.reduce((sum, info, n) => sum + (info[(metas[n] as LocalCopyMeta).kind]?.size ?? 0), 0),
  );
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
  if (response.status === 404) return (await built(meta, signal)) ? entry : "unavailable";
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
  entry = await completed(entry).catch(() => entry);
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
