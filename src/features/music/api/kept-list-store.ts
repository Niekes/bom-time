/**
 * What Kept Lists (ADR 0026) keep on the phone besides the copies: the lists themselves, and
 * which copy plays now, so a check leaves that one until it stops.
 */

// The Kept Lists (ADR 0026), beside the copies' folder: that one holds only copies
const KEPT_LISTS = "kept-lists.json";

/** The Kept Lists this phone noted, as stored; none before the first. */
export const readKeptLists = async (): Promise<unknown> => {
  const root = await navigator.storage.getDirectory();
  const file = await root.getFileHandle(KEPT_LISTS).then(
    (handle) => handle.getFile(),
    () => null,
  );
  return file ? (JSON.parse(await file.text()) as unknown) : [];
};

/** Stores the Kept Lists in place of the last. */
export const writeKeptLists = async (lists: unknown) => {
  const root = await navigator.storage.getDirectory();
  const writable = await (await root.getFileHandle(KEPT_LISTS, { create: true })).createWritable();
  await writable.write(JSON.stringify(lists));
  await writable.close();
};

// The video playing from its Local Copy now: a Kept List leaves that copy until it stops (ADR 0026)
let playing: string | null = null;

/** Notes which video plays from its Local Copy now, or none. */
export const markPlaying = (videoId: string | null) => {
  playing = videoId;
};

/** The video playing from its Local Copy now, if any. */
export const playingCopy = () => playing;
