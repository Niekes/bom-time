"use client";

import { useDocumentVisibility, useEventListener, useMount } from "ahooks";
import { useEffect, useSyncExternalStore } from "react";

import {
  allFit,
  completeLocalCopies,
  deleteAllLocalCopies,
  deleteLocalCopy,
  listLocalCopies,
  type LocalCopy,
  localCopyKey,
  type LocalCopyMeta,
  planLocalCopies,
  transfer,
  type TransferResult,
} from "@/features/music/api/local-copy-store";

type Problem = Exclude<TransferResult, "done">;
type Key = Pick<LocalCopyMeta, "videoId" | "kind">;

/** The phone's Local Copies (null until read), which are being transferred, and why one stopped. */
export type LocalCopies = {
  copies: LocalCopy[] | null;
  running: ReadonlySet<string>;
  problems: ReadonlyMap<string, Problem>;
};

// One store for the whole page: a transfer outlives the watch page that started it
const EMPTY: LocalCopies = { copies: null, running: new Set(), problems: new Map() };
let state = EMPTY;
const listeners = new Set<() => void>();
// Each running transfer: how to stop it, and when it has stopped
const transfers = new Map<string, { controller: AbortController; done: Promise<void> }>();
// Copies being deleted: a resume in the meantime would bring them back
const removing = new Set<string>();
// While every copy is being deleted, no copy starts: a new one would make the folder anew
let clearing = false;

const set = (next: Partial<LocalCopies>) => {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
};

// Reads the phone's copies anew, and returns them
const reload = () =>
  listLocalCopies().then(
    (copies) => {
      set({ copies });
      return copies;
    },
    () => {
      set({ copies: [] });
      return [];
    },
  );

// Drops a deleted copy from the list without reading every copy again: stopping a long Kept List
// deletes hundreds
const forget = (key: string) => {
  if (state.copies) set({ copies: state.copies.filter((c) => localCopyKey(c) !== key) });
};

const progress = (meta: LocalCopyMeta, stored: number, size: number | null) => {
  const key = localCopyKey(meta);
  // Read before any transfer starts: keepAllLocally and resume read them first
  const copies = state.copies as LocalCopy[];
  const copy = { ...meta, stored, size };
  set({
    copies: copies.some((c) => localCopyKey(c) === key)
      ? copies.map((c) => (localCopyKey(c) === key ? copy : c))
      : [...copies, copy],
  });
};

const finish = async (meta: LocalCopyMeta, result: TransferResult, cancelled: boolean) => {
  const key = localCopyKey(meta);
  transfers.delete(key);
  const running = new Set(state.running);
  running.delete(key);
  const problems = new Map(state.problems);
  if (result !== "done" && !cancelled) problems.set(key, result);
  set({ running, problems });
  // A copy that never fit, or of a video without a sound stream, is no copy: nothing to resume
  if (result === "no-space" || result === "unavailable") {
    await deleteLocalCopy(meta);
    forget(key);
  }
};

// Starts copying a video onto this phone; false when it cannot start (already running, being deleted)
const keepLocally = ({ videoId, kind, title, author, lengthSeconds }: LocalCopyMeta) => {
  const meta = { videoId, kind, title, author, lengthSeconds };
  const key = localCopyKey(meta);
  if (clearing || transfers.has(key) || removing.has(key)) return false;
  // A lost connection is expected here (a locked phone): it shows as failed and resumes later
  const controller = new AbortController();
  const done = transfer(
    meta,
    (stored, size) => {
      progress(meta, stored, size);
    },
    controller.signal,
  )
    .catch((error: unknown): TransferResult => {
      console.error("Local Copy transfer stopped", error);
      return "failed";
    })
    .then((result) => finish(meta, result, controller.signal.aborted));
  transfers.set(key, { controller, done });
  return true;
};

// The copies waiting their turn: one loop copies them one after another, so a long list never
// floods the server. Each counts as running from the moment it waits
const queue: LocalCopyMeta[] = [];
let draining = false;

const stopWaiting = (keys: string[]) => {
  const running = new Set(state.running);
  for (const key of keys) running.delete(key);
  set({ running });
};

// A full phone stops the rest too: their entries go (they cannot fit either), or every resume
// would try them again
const dropWaiting = async () => {
  const dropped = queue.splice(0);
  stopWaiting(dropped.map(localCopyKey));
  for (const meta of dropped) await deleteLocalCopy(meta).catch(() => undefined);
  await reload();
};

const drain = async () => {
  draining = true;
  for (let meta = queue.shift(); meta; meta = queue.shift()) {
    const key = localCopyKey(meta);
    if (!keepLocally(meta)) {
      stopWaiting([key]);
      continue;
    }
    // A failed clean-up after the transfer must not stop the line
    await transfers.get(key)?.done.catch(() => undefined);
    if (state.problems.get(key) === "no-space") await dropWaiting();
  }
  draining = false;
};

// Lines the copies up; the caller marks them running first (wait)
const enqueue = (metas: LocalCopyMeta[]) => {
  queue.push(...metas);
  if (!draining) void drain();
};

const wait = (metas: LocalCopyMeta[]) => {
  const keys = metas.map(localCopyKey);
  const problems = new Map(state.problems);
  for (const key of keys) problems.delete(key);
  set({ running: new Set([...state.running, ...keys]), problems });
};

/** Whether the video is on this phone, in either kind: Audio-only mode plays a picture copy's sound too. */
export const isKept = (copies: LocalCopy[], videoId: string) =>
  copies.some((c) => c.videoId === videoId && c.stored === c.size);

// keepAllLocally, once the phone's copies are read
const keepMissing = async (metas: LocalCopyMeta[], copies: LocalCopy[]) => {
  // One without a sound stream is not tried again until the app reloads (ADR 0019)
  const missing = [...new Map(metas.map((meta) => [localCopyKey(meta), meta])).values()].filter(
    (meta) =>
      !isKept(copies, meta.videoId) &&
      !state.running.has(localCopyKey(meta)) &&
      state.problems.get(localCopyKey(meta)) !== "unavailable",
  );
  const [first] = missing;
  if (!first) return;
  // Running at once: the button shows it during the check, and a second tap adds nothing
  wait(missing);
  // A phone that cannot estimate its space leaves the check to each transfer
  if (!(await allFit(missing).catch(() => true))) {
    stopWaiting(missing.map(localCopyKey));
    set({ problems: new Map([...state.problems, [localCopyKey(first), "no-space"]]) });
    return;
  }
  // One the user deleted meanwhile is no longer running: it stays out, also after a reload
  const stillRunning = () => missing.filter((meta) => state.running.has(localCopyKey(meta)));
  // Written down first, so after a reload the resume goes on with the rest
  await planLocalCopies(stillRunning()).catch(() => undefined);
  enqueue(stillRunning());
};

/**
 * Copies the videos onto this phone one after another, each once, passing over the ones already
 * there or on their way. Refuses at once when they cannot all fit, and stops if the phone fills up.
 */
export const keepAllLocally = (metas: LocalCopyMeta[]) =>
  // Before the copies are read every video would look missing; once read, nothing waits
  state.copies
    ? keepMissing(metas, state.copies)
    : reload().then((copies) => keepMissing(metas, copies));

/**
 * Resolves once none of the copies is running any more: true when every one is kept or the
 * video has no sound stream, false when one failed or did not fit.
 */
export const whenKept = (metas: Key[]) =>
  new Promise<boolean>((resolve) => {
    const keys = metas.map(localCopyKey);
    const check = () => {
      if (keys.some((key) => state.running.has(key))) return;
      listeners.delete(check);
      resolve(
        metas.every(
          (meta) =>
            isKept(state.copies ?? [], meta.videoId) ||
            state.problems.get(localCopyKey(meta)) === "unavailable",
        ),
      );
    };
    listeners.add(check);
    check();
  });

/**
 * Deletes every Local Copy of the video, in either kind, as removeLocalCopy does: one still on
 * its way too, which is cancelled.
 */
export const removeCopiesOf = async (videoId: string) => {
  for (const kind of ["audio", "video"] as const) await removeLocalCopy({ videoId, kind });
};

/** Cancels a running transfer and deletes the Local Copy, whole or half. */
export const removeLocalCopy = async (copy: Key) => {
  const key = localCopyKey(copy);
  removing.add(key);
  // One still waiting its turn (or its size check) is taken out of line, or it would be copied again
  const waiting = queue.findIndex((meta) => localCopyKey(meta) === key);
  if (waiting !== -1) queue.splice(waiting, 1);
  if (!transfers.has(key)) stopWaiting([key]);
  const running = transfers.get(key);
  running?.controller.abort();
  try {
    // A piece being written when the user taps lands first; deleting before it would leave it behind
    await running?.done;
    await deleteLocalCopy(copy);
    forget(key);
  } finally {
    removing.delete(key);
  }
};

/**
 * Deletes every Local Copy at once, with any file a failed delete left behind. Every transfer
 * stops first, and none starts until the delete is done. If the phone refuses, the copies are
 * read again, so the list shows what is left.
 */
export const removeAllLocalCopies = async () => {
  clearing = true;
  // Nothing counts as running now: a copy still waiting for its space check is left out
  queue.splice(0);
  set({ running: new Set() });
  const running = [...transfers.values()];
  for (const { controller } of running) controller.abort();
  try {
    // A piece being written when the user taps lands first: the folder refuses to go until then
    await Promise.allSettled(running.map(({ done }) => done));
    await deleteAllLocalCopies().catch(async (error: unknown) => {
      await reload();
      throw error;
    });
    set({ copies: [] });
  } finally {
    clearing = false;
  }
};

// The server never transfers, so its state is the empty one too
const snapshot = () => state;

const subscribe = (listener: () => void) => {
  if (state.copies === null) void reload();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const noSubscription = () => () => {};
// Writing a file piece by piece came with Safari 26 (ADR 0011)
const canKeep = () =>
  typeof FileSystemFileHandle !== "undefined" && "createWritable" in FileSystemFileHandle.prototype;

/** Whether this browser can keep Local Copies; never on the server. */
export const useCanKeepLocally = () => useSyncExternalStore(noSubscription, canKeep, () => false);

/** The phone's Local Copies and their transfers, read on first use. */
export const useLocalCopies = () => useSyncExternalStore(subscribe, snapshot, snapshot);

const resume = () => {
  const unfinished = (state.copies ?? []).filter(
    (copy) =>
      copy.stored !== copy.size &&
      !state.running.has(localCopyKey(copy)) &&
      !removing.has(localCopyKey(copy)),
  );
  if (unfinished.length === 0) return;
  wait(unfinished);
  enqueue(unfinished);
};

/**
 * Goes on with unfinished transfers when the app opens or comes back to the front, and completes
 * older copies for Offline.
 */
export const useResumeLocalCopies = () => {
  useMount(() => {
    // Online, copies kept before Offline existed get what it needs
    void reload()
      .then(resume)
      .then(completeLocalCopies)
      .catch(() => undefined);
  });
  useEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible") resume();
    },
    { target: () => document },
  );
};

/**
 * Keeps the screen on while copies run, on any page: the phone locking itself would pause them
 * (ADR 0011). iOS lets the lock go while the app is in the back; it is taken again on its return.
 */
// shortcut: a browser without it, or a refused lock (Low Power Mode), locks on its own as before; ask again on an interval if that shows
export const useWakeLockWhileCopying = () => {
  const copying = useLocalCopies().running.size > 0;
  const visible = useDocumentVisibility() === "visible";
  useEffect(() => {
    if (!copying || !visible || !("wakeLock" in navigator)) return;
    // The request, not its answer: a lock that arrives after the copies ended is let go too
    const lock = navigator.wakeLock.request("screen").catch(() => null);
    return () => {
      void lock.then((sentinel) => sentinel?.release());
    };
  }, [copying, visible]);
};
