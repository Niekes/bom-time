"use client";

import { useFollowKeptLists } from "@/features/music/hooks/kept-lists";
import {
  useResumeLocalCopies,
  useWakeLockWhileCopying,
} from "@/features/music/hooks/use-local-copies";

/**
 * Goes on with unfinished Local Copies, keeps the screen on while they copy, and checks the Kept
 * Lists on every signed-in page, without showing anything.
 */
export const LocalCopyResumer = () => {
  useResumeLocalCopies();
  useWakeLockWhileCopying();
  useFollowKeptLists();
  return null;
};
