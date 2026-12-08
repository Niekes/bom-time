"use client";

import { useFollowKeptLists } from "@/features/music/hooks/kept-lists";
import { useResumeLocalCopies } from "@/features/music/hooks/use-local-copies";

/** Goes on with unfinished Local Copies and checks the Kept Lists on every signed-in page, without showing anything. */
export const LocalCopyResumer = () => {
  useResumeLocalCopies();
  useFollowKeptLists();
  return null;
};
