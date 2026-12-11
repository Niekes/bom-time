import { and, desc, eq } from "drizzle-orm";

import { SAVED_VIDEOS_LIMIT, type SavedVideoInput } from "@/features/music/api/saved-videos-input";
import type { SavedVideo } from "@/features/music/types/saved-videos";
import { db } from "@/lib/db/drizzle";
import { savedVideos } from "@/lib/db/schema";

/** The user's Saved Videos, newest saved first. */
export const listSavedVideos = async (userId: string): Promise<SavedVideo[]> =>
  db
    .select({
      videoId: savedVideos.videoId,
      title: savedVideos.title,
      author: savedVideos.author,
      authorId: savedVideos.authorId,
      lengthSeconds: savedVideos.lengthSeconds,
    })
    .from(savedVideos)
    .where(eq(savedVideos.userId, userId))
    .orderBy(desc(savedVideos.createdAt))
    .limit(SAVED_VIDEOS_LIMIT);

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
