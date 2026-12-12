"use client";

import { cn } from "cn";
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
  const { ref, close, dim } = useModalDialog(open, onClose);
  return (
    <Actions
      component="dialog"
      ref={ref}
      opened={open}
      inert={!open}
      // Konsta's backdrop would sit outside the top layer: the dialog's own ::backdrop dims
      backdrop={false}
      aria-label={label}
      // A block even while closed: a hidden <dialog> would skip Konsta's slide. Konsta hides it
      // with translate alone, which the photo frame's Chromium 90 lacks (docs/adr/0036): invisible
      // too, once slid out; `!` beats Konsta's transition-transform
      className={cn(
        "m-0 mt-auto block max-h-none max-w-none border-0 bg-transparent p-0 text-foreground transition-[translate,visibility]!",
        !open && "invisible",
        dim,
      )}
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
