"use client";

import { cn } from "cn";
import { Dialog, DialogButton } from "konsta/react";
import { useId } from "react";

import { useModalDialog } from "@/lib/hooks/use-modal-dialog";

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Red, for a question before a delete; else the primary colour */
  destructive?: boolean;
};

/**
 * Konsta's iOS alert as a native modal <dialog>, like AppSheet (docs/adr/0018): asks before a
 * delete or another weighty step, Cancel first so it holds the focus. Escape cancels; a tap
 * beside it does not, as on iOS.
 */
export const AppConfirm = ({
  open,
  onClose,
  onConfirm,
  title,
  text,
  confirmLabel,
  cancelLabel,
  destructive = true,
}: Props) => {
  const titleId = useId();
  const textId = useId();
  const { ref, close, dim } = useModalDialog(open, onClose);
  return (
    <Dialog
      component="dialog"
      ref={ref}
      opened={open}
      inert={!open}
      // Konsta's backdrop would sit outside the top layer, boxed in by a blurred or moved ancestor
      backdrop={false}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={textId}
      title={<h2 id={titleId}>{title}</h2>}
      content={<p id={textId}>{text}</p>}
      // A block even while closed, like AppSheet: a hidden <dialog> would skip Konsta's fade
      className={cn("m-0 block border-0 p-0 text-foreground", dim)}
      buttons={
        <>
          <DialogButton onClick={close}>{cancelLabel}</DialogButton>
          <DialogButton
            strong
            // DialogButton takes no colours; `!` wins over its bg-primary
            className={destructive ? "bg-destructive! active:opacity-85" : undefined}
            onClick={() => {
              close();
              onConfirm();
            }}
          >
            {confirmLabel}
          </DialogButton>
        </>
      }
    />
  );
};
