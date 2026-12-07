"use client";

import { useEventListener } from "ahooks";
import { Link, Sheet } from "konsta/react";
import { type ReactNode, useEffect, useRef } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Names the sheet for screen readers; it has no visible title */
  label: string;
  closeLabel: string;
  children: ReactNode;
};

/**
 * Konsta's iOS sheet as a native modal <dialog> (docs/adr/0018): the browser traps focus, closes
 * it on Escape or the back gesture, makes the page inert and returns focus. A tap on the backdrop
 * and the X close it too. It stays rendered while closed, below the screen and inert, so what it
 * holds (a playing <video>) carries on.
 */
export const AppSheet = ({ open, onClose, label, closeLabel, children }: Props) => {
  // Konsta types its ref as a plain element; component="dialog" makes it a <dialog>
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    // Set once mounted: the Sheet always renders the dialog
    const dialog = ref.current as HTMLDialogElement;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  // Every way out (Escape, the back gesture, the X, the backdrop) ends in "close", the one
  // place that tells the caller; React's div typing lacks it
  useEventListener("close", onClose, { target: ref });
  const close = () => {
    (ref.current as HTMLDialogElement).close();
  };
  return (
    <Sheet
      component="dialog"
      ref={ref}
      opened={open}
      aria-label={label}
      inert={!open}
      // A tap on the backdrop lands on the dialog itself, outside its box; a key press on a
      // button inside clicks at 0,0 but targets the button
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const outside =
          event.clientY < box.top || event.clientX < box.left || event.clientX > box.right;
        if (event.target === event.currentTarget && outside) close();
      }}
      // The UA centres and pads a modal dialog; Konsta places it at the bottom. Konsta's own
      // backdrop shows beneath the top layer, so the dialog's is clear. It stays a
      // block while closed, which slides it out of view instead of hiding it
      className="bottom-auto m-0 block max-h-[90dvh] w-auto max-w-none overflow-y-auto! overscroll-contain border-0 p-0 text-foreground backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-transparent"
    >
      <div className="sticky top-0 z-10 flex justify-end bg-card p-2">
        <Link component="button" type="button" iconOnly aria-label={closeLabel} onClick={close}>
          {/* Lucide's X (ISC) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            className="size-6"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </Link>
      </div>
      <div className="mx-auto max-w-3xl px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
        {children}
      </div>
    </Sheet>
  );
};
