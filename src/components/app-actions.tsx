"use client";

import { Actions, ActionsButton, ActionsGroup, ActionsLabel } from "konsta/react";
import type { ReactNode } from "react";

import { useModalDialog } from "@/lib/hooks/use-modal-dialog";

type Props = {
  open: boolean;
  onClose: () => void;
  label: string;
  options: readonly { key: string; label: ReactNode; onPick: () => void }[];
  cancelLabel: string;
};

/**
 * Konsta's iOS action sheet as a native modal <dialog>, like AppConfirm (docs/adr/0018): a label,
 * one button per option and Cancel in its own group. A tap beside it cancels too.
 */
export const AppActions = ({ open, onClose, label, options, cancelLabel }: Props) => {
  const { ref, close } = useModalDialog(open, onClose);
  return (
    <Actions
      component="dialog"
      ref={ref}
      opened={open}
      // The dialog's own ::backdrop dims the page; Konsta's would sit beneath the top layer
      backdrop={false}
      aria-label={label}
      className="m-0 mt-auto max-h-none max-w-none border-0 bg-transparent p-0 text-foreground backdrop:bg-black/50"
      // A tap on the ::backdrop lands on the dialog itself
      onClick={(event: { target: unknown; currentTarget: unknown }) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <ActionsGroup>
        <ActionsLabel>{label}</ActionsLabel>
        {options.map((option) => (
          <ActionsButton
            key={option.key}
            onClick={() => {
              // Closed first: while it is modal the rest of the page is inert
              close();
              option.onPick();
            }}
          >
            {option.label}
          </ActionsButton>
        ))}
      </ActionsGroup>
      <ActionsGroup>
        <ActionsButton bold onClick={close}>
          {cancelLabel}
        </ActionsButton>
      </ActionsGroup>
    </Actions>
  );
};
