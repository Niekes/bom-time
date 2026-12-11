"use client";

import { cn } from "cn";
import { Toast } from "konsta/react";

import { useToast } from "@/lib/toast";

/**
 * Konsta's iOS toast, once in AppRoot, showing what `showToast` says (docs/conventions.md): from
 * the top over the navbar, announced politely. The text stays while it slides back up and fades.
 */
export const AppToast = () => {
  const { text, opened } = useToast();
  return (
    <Toast
      opened={opened}
      position="center"
      // <output> is a polite status region
      component="output"
      // `!` wins over Konsta's bottom-left-right placement and its slide down out of view
      className={cn(
        // 4.5rem in from each side clears the navbar's and the sheet header's buttons (up to 4rem)
        "top-safe right-safe-18! bottom-auto! left-safe-18!",
        // Only the pill takes taps, so the navbar's buttons beside it still work
        opened
          ? "pointer-events-none *:pointer-events-auto"
          : "translate-y-[calc(-100%-var(--k-safe-area-top))]!",
      )}
    >
      {text}
    </Toast>
  );
};
