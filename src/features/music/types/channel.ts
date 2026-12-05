import type { SearchVideo } from "@/features/music/types/search";

/** A channel's header; thumbnail is a path on the stream proxy, if it has one. */
export type Channel = {
  channelId: string;
  name: string;
  subCount: number;
  thumbnail: string | null;
  description: string;
};

/** One page of a channel's videos, newest first, and Invidious's token for the next, if any. */
export type ChannelVideosPage = { items: SearchVideo[]; next: string | null };
