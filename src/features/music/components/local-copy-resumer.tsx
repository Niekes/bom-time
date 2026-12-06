"use client";

import { useResumeLocalCopies } from "@/features/music/hooks/use-local-copies";

/** Goes on with unfinished Local Copies on every signed-in page, without showing anything. */
export const LocalCopyResumer = () => {
  useResumeLocalCopies();
  return null;
};
