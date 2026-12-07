import type { SavedVideoInput } from "@/features/music/api/saved-videos-input";

/** A video on the user's Saved Videos list. */
export type SavedVideo = SavedVideoInput & { videoId: string };
