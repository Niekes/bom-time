"use client";

import { useEventListener, useMount } from "ahooks";
import { useSyncExternalStore } from "react";

import {
  allFit,
  completeLocalCopies,
  deleteLocalCopy,
  listLocalCopies,
  type LocalCopy,
  localCopyKey,
  type LocalCopyMeta,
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

const set = (next: Partial<LocalCopies>) => {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
};

const reload = () =>
  listLocalCopies().then(
    (copies) => {
      set({ copies });
    },
    () => {
      set({ copies: [] });
    },
  );

const progress = (meta: LocalCopyMeta, stored: number, size: number | null) => {
  const key = localCopyKey(meta);
  const copies = state.copies ?? [];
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
  // A copy that never fit is no copy: nothing to resume
  if (result === "no-space") {
    await deleteLocalCopy(meta);
    await reload();
  }
};

/** Starts or resumes copying a video onto this phone; does nothing while it already runs. */
export const keepLocally = ({ videoId, kind, title, author, lengthSeconds }: LocalCopyMeta) => {
  const meta = { videoId, kind, title, author, lengthSeconds };
  const key = localCopyKey(meta);
  if (transfers.has(key) || removing.has(key)) return;
  const controller = new AbortController();
  const problems = new Map(state.problems);
  problems.delete(key);
  set({ running: new Set([...state.running, key]), problems });
  // A lost connection is expected here (a locked phone): it shows as failed and resumes later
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
};

const isKept = (meta: Key) =>
  state.copies?.some((c) => localCopyKey(c) === localCopyKey(meta) && c.stored === c.size) ?? false;

/**
 * Copies the videos onto this phone one after another, so the server builds one file at a time.
 * Skips the ones already there; refuses at once when they cannot all fit, and stops if the phone
 * fills up on the way.
 */
export const keepAllLocally = async (metas: LocalCopyMeta[]) => {
  const missing = metas.filter((meta) => !isKept(meta));
  const [first] = missing;
  if (!first) return;
  // Sizes the server cannot tell leave the check to each transfer
  if (!(await allFit(missing).catch(() => true))) {
    set({ problems: new Map([...state.problems, [localCopyKey(first), "no-space"]]) });
    return;
  }
  for (const meta of missing) {
    const key = localCopyKey(meta);
    keepLocally(meta);
    await transfers.get(key)?.done;
    if (state.problems.get(key) === "no-space") return;
  }
};

/** Cancels a running transfer and deletes the Local Copy, whole or half. */
export const removeLocalCopy = async (copy: Key) => {
  const key = localCopyKey(copy);
  removing.add(key);
  const running = transfers.get(key);
  running?.controller.abort();
  try {
    // A piece being written when the user taps lands first; deleting before it would leave it behind
    await running?.done;
    await deleteLocalCopy(copy);
    await reload();
  } finally {
    removing.delete(key);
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
  for (const copy of state.copies ?? []) {
    if (copy.stored !== copy.size) keepLocally(copy);
  }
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
