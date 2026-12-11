import { and, desc, eq, lt } from "drizzle-orm";

import type { ProgressInput } from "@/features/music/api/progress-input";
import type { HistoryEntry } from "@/features/music/types/progress";
import { db } from "@/lib/db/drizzle";
import { progress } from "@/lib/db/schema";

// shortcut: the history shows the latest 200 entries, add paging if anyone misses older ones
const HISTORY_LIMIT = 200;

const own = (userId: string, videoId: string) =>
  and(eq(progress.userId, userId), eq(progress.videoId, videoId));

/**
 * Saves where the user is in the video; the newest save is the one that counts, so Progress
 * kept Offline and sent later (with its time, never one ahead of now) loses to a newer one.
 */
export const saveProgress = async (
  userId: string,
  videoId: string,
  { at, ...input }: ProgressInput,
) => {
  const updatedAt = new Date(Math.min(at ?? Date.now(), Date.now()));
  await db
    .insert(progress)
    .values({ userId, videoId, ...input, updatedAt })
    .onConflictDoUpdate({
      target: [progress.userId, progress.videoId],
      // $onUpdate does not run on an upsert's update
      set: { ...input, updatedAt },
      setWhere: lt(progress.updatedAt, updatedAt),
    });
};

/** The user's history: their Progress, newest first. */
export const listProgress = async (userId: string): Promise<HistoryEntry[]> => {
  const rows = await db
    .select()
    .from(progress)
    .where(eq(progress.userId, userId))
    .orderBy(desc(progress.updatedAt))
    .limit(HISTORY_LIMIT);
  return rows.map(({ userId: _, createdAt: __, updatedAt, ...entry }) => ({
    ...entry,
    watchedAt: updatedAt.toISOString(),
  }));
};

/** Removes one entry from the user's history. */
export const deleteProgress = async (userId: string, videoId: string) => {
  await db.delete(progress).where(own(userId, videoId));
};
