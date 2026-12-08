"use client";

import { useSyncExternalStore } from "react";

type Toast = { text: string; opened: boolean };

// One toast for the whole app, outside React: a removal may unmount the button that asked for it
const CLOSED: Toast = { text: "", opened: false };
let state = CLOSED;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const set = (next: Toast) => {
  state = next;
  for (const listener of listeners) listener();
};

/** Shows a short note for 2.5 s after something the user did worked or failed; a new one replaces it. */
export const showToast = (text: string) => {
  clearTimeout(timer);
  set({ text, opened: true });
  timer = setTimeout(() => {
    set({ ...state, opened: false });
  }, 2500);
};

/**
 * Says `done` once the promise resolves, `failed` (if given) once it rejects: from the promise, so
 * it still shows when the user has left the page that started it.
 */
export const toastWhen = (promise: Promise<unknown>, done: string, failed?: string) => {
  promise.then(
    () => {
      showToast(done);
    },
    () => {
      if (failed) showToast(failed);
    },
  );
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const snapshot = () => state;
const serverSnapshot = () => CLOSED;

/** The toast showing now, for AppToast; closed on the server. */
export const useToast = () => useSyncExternalStore(subscribe, snapshot, serverSnapshot);
