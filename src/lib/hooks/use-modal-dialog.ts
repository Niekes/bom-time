"use client";

import { useEventListener } from "ahooks";
import { useEffect, useRef } from "react";

/**
 * Drives a Konsta overlay rendered as a native <dialog> (docs/adr/0018): opens it modal while
 * `open`, and reports every way out (Escape, the back gesture, `close()`) through `onClose`.
 */
export const useModalDialog = (open: boolean, onClose: () => void) => {
  // Konsta types its ref as a plain element; component="dialog" makes it a <dialog>
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    // Set once mounted: Konsta always renders the dialog
    const dialog = ref.current as HTMLDialogElement;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  // "close" is the one place that tells the caller; React's div typing lacks it
  useEventListener("close", onClose, { target: ref });
  const close = () => {
    (ref.current as HTMLDialogElement).close();
  };
  return { ref, close };
};
