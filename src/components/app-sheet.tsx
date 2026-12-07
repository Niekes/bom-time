"use client";

import { useEventListener } from "ahooks";
import { Sheet } from "konsta/react";
import { type ReactNode, useEffect, useRef } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Names the sheet for screen readers; it has no visible title */
  label: string;
  closeLabel: string;
  children: ReactNode;
};

/** The X: it floats over the content without a bar, so the sheet's rounded top stays in view. */
const CloseButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <div className="sticky top-0 z-10 h-0">
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="absolute inset-e-2 top-2 flex size-11 items-center justify-center active:opacity-30"
    >
      {/* Konsta's iOS clear button (MIT) as the search field draws it, in a 44px touch target */}
      <svg aria-hidden="true" viewBox="0 0 28 28" fill="currentColor" className="size-7 opacity-45">
        <path d="M14,0 C21.7319865,0 28,6.2680135 28,14 C28,21.7319865 21.7319865,28 14,28 C6.2680135,28 0,21.7319865 0,14 C0,6.2680135 6.2680135,0 14,0 Z M18.9393398,6.93933983 L14,11.8786797 L9.06066017,6.93933983 L6.93933983,9.06066017 L11.8786797,14 L6.93933983,18.9393398 L9.06066017,21.0606602 L14,16.1213203 L18.9393398,21.0606602 L21.0606602,18.9393398 L16.1213203,14 L21.0606602,9.06066017 L18.9393398,6.93933983 Z" />
      </svg>
    </button>
  </div>
);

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
      <CloseButton label={closeLabel} onClick={close} />
      {/* pt-10 keeps the content's top clear of the X */}
      <div className="mx-auto max-w-3xl px-4 pt-10 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
        {children}
      </div>
    </Sheet>
  );
};
