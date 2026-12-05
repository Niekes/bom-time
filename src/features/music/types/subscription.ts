import type { SearchVideo } from "@/features/music/types/search";

/** A channel the user subscribed to; thumbnail is a path on the stream proxy, if it has one. */
export type Subscription = { channelId: string; name: string; thumbnail: string | null };

/** The user's Feed, and whether they have any Subscription at all (for the empty state). */
export type Feed = { subscribed: boolean; items: SearchVideo[] };
