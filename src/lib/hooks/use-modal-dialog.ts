"use client";

import { useEventListener } from "ahooks";
import { cn } from "cn";
import { useEffect, useRef } from "react";

// shortcut: Konsta's duration-400 (Dialog, Sheet) copied by hand, wait for transitionend if it changes
const EXIT_MS = 400;

/**
 * Drives a Konsta overlay rendered as a native <dialog> (docs/adr/0018): opens it modal while
 * `open`, and keeps it modal while Konsta's transition takes it out, so it and its dimming stay
 * above everything; the page stays inert that long, also while the caller acts on a choice. `close()`
 * only reports through `onClose`, whose caller then clears `open`; the ways out the browser takes
 * itself (Escape, the back gesture) close at once and report there too. `dim` is the classes for
 * a dialog that dims the page through its own ::backdrop, fading in and out.
 */
export const useModalDialog = (open: boolean, onClose: () => void) => {
  // Konsta types its ref as a plain element; component="dialog" makes it a <dialog>
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    // Set once mounted: Konsta always renders the dialog
    const dialog = ref.current as HTMLDialogElement;
    if (open && !dialog.open) dialog.showModal();
    if (open || !dialog.open) return;
    const timer = setTimeout(() => {
      dialog.close();
    }, EXIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [open]);
  // Only a close the browser makes while still open is news to the caller
  useEventListener(
    "close",
    () => {
      if (open) onClose();
    },
    { target: ref },
  );
  const dim = cn(
    "backdrop:animate-in backdrop:bg-black/50 backdrop:transition-opacity backdrop:duration-300 backdrop:fade-in",
    !open && "backdrop:opacity-0",
  );
  return { ref, close: onClose, dim };
};
