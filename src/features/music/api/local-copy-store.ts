import { ROUTES } from "@/const/routes";
import { fetchDownloads, fetchPlaying, fetchStreamPart } from "@/features/music/api/saved-progress";
import type { PlayingData } from "@/features/music/types/playing";
import type { PlaybackList } from "@/features/music/types/playlist";
import type { SkipSegment } from "@/features/music/types/skip";
import { LOCAL_LIST } from "@/features/music/utils/offline";

/** Which copy of a video: picture and sound (kept before ADR 0019), or sound only. */
type DownloadKind = "video" | "audio";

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

// The sidecar: the size of the stream the bytes come from. Entries written before ADR 0027 also
// hold the ETag of the server's file they came from
type Entry = LocalCopyMeta & { size: number | null; etag?: string | null };

/**
 * How a transfer ended: "failed" may work later (no network), "unavailable" never will (the video
 * has no sound stream). A cancelled one throws instead.
 */
export type TransferResult = "done" | "no-space" | "failed" | "unavailable";

// A piece that brings nothing for this long has stalled; the wake lock would keep the screen on for it
const STALL_MS = 60_000;
const ENTRY = ".json";
const DATA = ".data";

// The folder in the app's private storage that holds every Local Copy
const LOCAL_COPIES_FOLDER = "local-copies";

// The thumbnails of Local Copies, which the service worker (utils/service-worker.ts) serves Offline
const THUMBNAILS = "thumbnails";
// The two sizes the app shows (utils/paths.ts videoThumbnail), written out: paths has fan-in enough
const thumbnailsOf = (videoId: string) =>
  ["mqdefault", "hqdefault"].map((size) => `${ROUTES.musicStream}/vi/${videoId}/${size}.jpg`);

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

const hasEntry = (dir: FileSystemDirectoryHandle, name: string) =>
  dir.getFileHandle(name + ENTRY).then(
    () => true,
    () => false,
  );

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
      lengthSeconds: copy.lengthSeconds,
      published: 0,
      viewCount: 0,
    },
    segments: copy.segments ?? [],
    list,
  };
};

// The Cache API is missing outside a secure context (and in tests); thumbnails are a nicety
const thumbnails = () =>
  typeof caches === "undefined" ? Promise.reject(new Error("No caches")) : caches.open(THUMBNAILS);

/** Deletes a Local Copy, finished or not, and its video's thumbnails once no copy is left. */
export const deleteLocalCopy = async (copy: Pick<LocalCopyMeta, "videoId" | "kind">) => {
  const dir = await folder();
  for (const suffix of [ENTRY, DATA]) {
    await dir.removeEntry(nameOf(copy) + suffix).catch(() => undefined);
  }
  // The video's other kind keeps them; only it is looked at, not every copy
  const other: DownloadKind = copy.kind === "audio" ? "video" : "audio";
  if (await hasEntry(dir, nameOf({ videoId: copy.videoId, kind: other }))) return;
  await thumbnails()
    .then((cache) => Promise.all(thumbnailsOf(copy.videoId).map((url) => cache.delete(url))))
    .catch(() => undefined);
};

/**
 * Deletes every Local Copy at once: the whole folder, with whatever a failed delete left behind
 * unlisted, and every thumbnail. Their transfers must have stopped: a file being written refuses.
 */
export const deleteAllLocalCopies = async () => {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(LOCAL_COPIES_FOLDER, { recursive: true }).catch((error: unknown) => {
    // Never made, or already gone: nothing to delete
    if (!(error instanceof DOMException && error.name === "NotFoundError")) throw error;
  });
  if (typeof caches !== "undefined") await caches.delete(THUMBNAILS).catch(() => false);
};

/**
 * Adds what Offline needs to a copy's entry: the channel id, the Skip Segments with the user's
 * choices now, and the thumbnails. Fails (to be tried again later) while the server is out of reach.
 */
const completed = async (entry: Entry): Promise<Entry> => {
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
    if (!(await hasEntry(dir, nameOf(meta)))) await writeEntry(dir, { ...meta, size: null });
  }
};

const fits = async (bytes: number) => {
  const { quota = 0, usage = 0 } = await navigator.storage.estimate();
  return bytes <= quota - usage;
};

// The sound of a second of video: AAC at about 128 kbit/s (16 KB), with a margin (ADR 0027)
// shortcut: a list of richer sound can pass and stop at the full phone, as before; ask the server for sizes if that shows
const BYTES_PER_SECOND = 18_000;

/**
 * Whether all these copies fit on the phone together, told from their lengths without asking the
 * server (ADR 0027); each transfer still checks its own file.
 */
export const allFit = (metas: LocalCopyMeta[]) =>
  fits(metas.reduce((sum, meta) => sum + meta.lengthSeconds * BYTES_PER_SECOND, 0));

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

// Where the copy comes from: the video's sound stream on the stream route (ADR 0027); none for a
// picture copy, which nothing finishes any more
const sourceOf = async ({ videoId, kind }: LocalCopyMeta) =>
  kind === "audio" ? (await fetchDownloads(videoId)).audio : null;

// shortcut: resumes by size alone, so a stream re-encoded to the same size would resume onto other bytes; compare the first piece if that shows
/**
 * Copies the video's sound stream into the phone in chunks, from where it stopped while the stream
 * is the same size; another size starts it over.
 */
export const transfer = async (
  meta: LocalCopyMeta,
  onProgress: (stored: number, size: number | null) => void,
  signal: AbortSignal,
): Promise<TransferResult> => {
  const dir = await folder();
  const name = nameOf(meta);
  let entry = await readEntry(dir, name).catch((): Entry => ({ ...meta, size: null }));
  entry = await completed(entry).catch(() => entry);
  await writeEntry(dir, entry);
  // Asks iOS to keep the files; for a home-screen app it agrees without a dialog
  void navigator.storage.persist();
  const data = await dataOf(dir, name);
  let stored = (await data.getFile()).size;
  onProgress(stored, entry.size);
  const source = await sourceOf(meta);
  if (!source) return "unavailable";
  if (entry.size !== source.size) {
    if (!(await fits(source.size))) return "no-space";
    // Bytes of another stream: emptied before the new size is noted, so they never pass for it
    if (stored > 0) await writeAt(name + DATA, 0, new Blob());
    entry = { ...entry, size: source.size };
    await writeEntry(dir, entry);
    stored = 0;
  }
  while (stored < source.size) {
    const response = await fetchStreamPart(
      source.url,
      stored,
      AbortSignal.any([signal, AbortSignal.timeout(STALL_MS)]),
    );
    if (response.status !== 206) return "failed";
    // Each piece is committed on its own: a lost connection costs at most one piece
    await writeAt(name + DATA, stored, await response.blob());
    const next = (await data.getFile()).size;
    // A piece without bytes would ask for the same one forever
    if (next === stored) return "failed";
    stored = next;
    onProgress(stored, entry.size);
  }
  return "done";
};
