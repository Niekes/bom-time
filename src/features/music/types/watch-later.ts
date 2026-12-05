import type { WatchLaterInput } from "@/features/music/api/watch-later-input";

/** A video on the user's Watch Later list. */
export type WatchLaterEntry = WatchLaterInput & { videoId: string };
