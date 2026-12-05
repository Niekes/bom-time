import { and, desc, eq } from "drizzle-orm";

import type { WatchLaterInput } from "@/features/music/api/watch-later-input";
import type { WatchLaterEntry } from "@/features/music/types/watch-later";
import { db } from "@/lib/db/drizzle";
import { watchLater } from "@/lib/db/schema";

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
