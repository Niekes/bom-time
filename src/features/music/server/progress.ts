import { and, desc, eq, inArray, lt } from "drizzle-orm";

import type { ProgressInput } from "@/features/music/api/progress-input";
import { removeFromWatchLater } from "@/features/music/server/watch-later";
import type { HistoryEntry } from "@/features/music/types/progress";
import type { SearchItem } from "@/features/music/types/search";
import { isWatched, watchedShare } from "@/features/music/utils/progress";
import { db } from "@/lib/db/drizzle";
import { progress } from "@/lib/db/schema";

// shortcut: the history shows the latest 200 entries, add paging if anyone misses older ones
const HISTORY_LIMIT = 200;

const own = (userId: string, videoId: string) =>
  and(eq(progress.userId, userId), eq(progress.videoId, videoId));

/**
 * Saves where the user is in the video; the newest save is the one that counts, so Progress
 * kept Offline and sent later (with its time, never one ahead of now) loses to a newer one.
 * A video watched to the end leaves the user's Watch Later.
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
  if (isWatched(input)) await removeFromWatchLater(userId, videoId);
};

/** The user's saved position in the video, or null. */
export const getProgress = async (userId: string, videoId: string) => {
  const [row] = await db
    .select({ position: progress.position, duration: progress.duration })
    .from(progress)
    .where(own(userId, videoId));
  return row ?? null;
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

/** The page, with how much of each video the user has seen, for the cards' progress bars. */
export const withProgress = async <P extends { items: SearchItem[] }>(
  userId: string,
  page: P,
): Promise<P> => ({ ...page, items: await addProgress(userId, page.items) });

const addProgress = async <T extends SearchItem>(userId: string, items: T[]) => {
  const ids = items.flatMap((item) => (item.type === "video" ? [item.videoId] : []));
  if (ids.length === 0) return items;
  const rows = await db
    .select({ videoId: progress.videoId, position: progress.position, duration: progress.duration })
    .from(progress)
    .where(and(eq(progress.userId, userId), inArray(progress.videoId, ids)));
  const seen = new Map(rows.map((row) => [row.videoId, watchedShare(row)]));
  return items.map((item) =>
    item.type === "video" && seen.has(item.videoId)
      ? { ...item, progress: seen.get(item.videoId) }
      : item,
  );
};
