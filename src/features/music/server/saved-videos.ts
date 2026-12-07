import { and, desc, eq, inArray } from "drizzle-orm";

import type { SavedVideoInput } from "@/features/music/api/saved-videos-input";
import type { Filed } from "@/features/music/types/folder";
import type { SavedVideo } from "@/features/music/types/saved-videos";
import { isWatched } from "@/features/music/utils/progress";
import { db } from "@/lib/db/drizzle";
import { progress, savedVideos } from "@/lib/db/schema";

// shortcut: the list (and so each Folder, filtered from it) shows the latest 200 videos, add paging if anyone saves more
const LIST_LIMIT = 200;

/** The user's Saved Videos, newest saved first, each with the Folder it is in. */
export const listSavedVideos = async (userId: string): Promise<(SavedVideo & Filed)[]> =>
  db
    .select({
      videoId: savedVideos.videoId,
      title: savedVideos.title,
      author: savedVideos.author,
      authorId: savedVideos.authorId,
      lengthSeconds: savedVideos.lengthSeconds,
      folderId: savedVideos.folderId,
    })
    .from(savedVideos)
    .where(eq(savedVideos.userId, userId))
    .orderBy(desc(savedVideos.createdAt))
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

/** Saves the video for later; saving it again keeps its place. */
export const saveVideo = async (userId: string, videoId: string, input: SavedVideoInput) => {
  await db
    .insert(savedVideos)
    .values({ userId, videoId, ...input })
    .onConflictDoNothing();
};

export const unsaveVideo = async (userId: string, videoId: string) => {
  await db
    .delete(savedVideos)
    .where(and(eq(savedVideos.userId, userId), eq(savedVideos.videoId, videoId)));
};
