import { and, desc, eq, inArray } from "drizzle-orm";

import type { WatchLaterInput } from "@/features/music/api/watch-later-input";
import type { WatchLaterEntry } from "@/features/music/types/watch-later";
import { isWatched } from "@/features/music/utils/progress";
import { db } from "@/lib/db/drizzle";
import { progress, watchLater } from "@/lib/db/schema";

// shortcut: the list shows the latest 200 videos, add paging if anyone saves more
const LIST_LIMIT = 200;

/** The user's Watch Later list, newest saved first. */
export const listWatchLater = async (userId: string): Promise<WatchLaterEntry[]> =>
  db
    .select({
      videoId: watchLater.videoId,
      title: watchLater.title,
      author: watchLater.author,
      authorId: watchLater.authorId,
      lengthSeconds: watchLater.lengthSeconds,
    })
    .from(watchLater)
    .where(eq(watchLater.userId, userId))
    .orderBy(desc(watchLater.createdAt))
    .limit(LIST_LIMIT);

/** Which of the videos the user already watched, for Autoplay to pass them by. */
export const listWatched = async (userId: string, videoIds: string[]) => {
  if (videoIds.length === 0) return new Set<string>();
  const seen = await db
    .select({ videoId: progress.videoId, position: progress.position, duration: progress.duration })
    .from(progress)
    .where(and(eq(progress.userId, userId), inArray(progress.videoId, videoIds)));
  return new Set(seen.filter(isWatched).map((row) => row.videoId));
};

/**
 * The list without the videos the user already watched (a video saved after watching it stays
 * on the list), for Autoplay to pass them by.
 */
export const listUnwatched = async (userId: string) => {
  const entries = await listWatchLater(userId);
  const watched = await listWatched(
    userId,
    entries.map((entry) => entry.videoId),
  );
  return entries.filter((entry) => !watched.has(entry.videoId));
};

/** Saves the video for later; saving it again keeps its place. */
export const addToWatchLater = async (userId: string, videoId: string, input: WatchLaterInput) => {
  await db
    .insert(watchLater)
    .values({ userId, videoId, ...input })
    .onConflictDoNothing();
};

export const removeFromWatchLater = async (userId: string, videoId: string) => {
  await db
    .delete(watchLater)
    .where(and(eq(watchLater.userId, userId), eq(watchLater.videoId, videoId)));
};
