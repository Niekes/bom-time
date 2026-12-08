"use client";

import { Link, Sheet, Toolbar, ToolbarPane } from "konsta/react";
import type { ReactNode } from "react";

import { AppToast } from "@/components/app-toast";
import { useModalDialog } from "@/lib/hooks/use-modal-dialog";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Names the sheet, and stands in its header */
  label: string;
  closeLabel: string;
  /** At the right of the header, on glass */
  right?: ReactNode;
  children: ReactNode;
};

/** Lucide's chevron-down (ISC): the sheet slides down out of view, it goes back to nothing. */
const ChevronDown = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-6"
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/**
 * Konsta's glass bar on top, sticky so the content scrolls under it: the close button on glass at
 * the left, the label in the middle, and at the right whatever the sheet puts there.
 */
const Header = ({
  label,
  closeLabel,
  onClose,
  right,
}: {
  label: string;
  closeLabel: string;
  onClose: () => void;
  right: ReactNode;
}) => (
  <Toolbar top className="sticky! top-0 pt-safe-2" innerClassName="w-full! items-center!">
    <ToolbarPane>
      <Link component="button" type="button" iconOnly aria-label={closeLabel} onClick={onClose}>
        <ChevronDown />
      </Link>
    </ToolbarPane>
    <p aria-hidden="true" className="truncate font-semibold">
      {label}
    </p>
    {/* A pane as wide as the close one keeps the label in the middle with nothing at the right */}
    {right ? (
      <ToolbarPane className="w-12 justify-center">{right}</ToolbarPane>
    ) : (
      <div className="w-12" />
    )}
  </Toolbar>
);

/**
 * Konsta's iOS sheet as a native modal <dialog> (docs/adr/0018): the browser traps focus, closes
 * it on Escape or the back gesture, makes the page inert and returns focus. The header's close
 * button closes it too; it fills the screen, so there is no backdrop to tap. It stays rendered
 * while closed, below the screen and inert, so what it holds (a playing <video>) carries on.
 */
export const AppSheet = ({ open, onClose, label, closeLabel, right, children }: Props) => {
  // Every way out (Escape, the back gesture, the close button) ends in onClose
  const { ref, close } = useModalDialog(open, onClose);
  return (
    <Sheet
      component="dialog"
      ref={ref}
      opened={open}
      aria-label={label}
      inert={!open}
      // The UA centres and pads a modal dialog; Konsta places it at the bottom. Konsta's own
      // backdrop shows beneath the top layer, so the dialog's is clear. It stays a
      // block while closed, which slides it out of view instead of hiding it
      className="bottom-auto m-0 block h-dvh max-h-dvh w-auto max-w-none overflow-y-auto! overscroll-contain border-0 p-0 text-foreground backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-transparent"
    >
      <Header label={label} closeLabel={closeLabel} onClose={close} right={right} />
      <div className="relative mx-auto max-w-3xl px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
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
