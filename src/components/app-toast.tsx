"use client";

import { Toast } from "konsta/react";

import { useToast } from "@/lib/toast";

/**
 * Konsta's iOS toast, once in AppRoot, showing what `showToast` says (docs/conventions.md): above
 * the tab bar and the mini bar, announced politely. The text stays while it fades out.
 */
export const AppToast = ({ className }: { className?: string }) => {
  const { text, opened } = useToast();
  return (
    <Toast
      opened={opened}
      position="center"
      // <output> is a polite status region
      component="output"
      // Over the mini bar (0.5rem gap + its 3.75rem); `!` wins over Konsta's bottom-safe-4
      className={className ?? "bottom-[calc(var(--tabbar-space)+5rem)]!"}
    >
      {text}
    </Toast>
  );
};
