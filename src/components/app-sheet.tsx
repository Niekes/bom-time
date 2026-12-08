"use client";

import { Sheet } from "konsta/react";
import { CircleX } from "lucide-react";
import type { ReactNode } from "react";

import { AppToast } from "@/components/app-toast";
import { useModalDialog } from "@/lib/hooks/use-modal-dialog";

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
      <CircleX className="size-7 opacity-45" />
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
  // Every way out (Escape, the back gesture, the X, the backdrop) ends in onClose
  const { ref, close } = useModalDialog(open, onClose);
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
      {/* The page's toast sits behind this modal, inert and unheard: a second one shows in here.
          Sticky at the bottom; contain-layout so the fixed toast places itself in this line */}
      <div className="sticky bottom-0 h-0 contain-[layout]">
        <AppToast className="bottom-4!" />
      </div>
    </Sheet>
  );
};
