import { createQueryKeyStore } from "@lukemorales/query-key-factory";

/** Every TanStack Query key in the app (docs/conventions.md). */
export const queryKeys = createQueryKeyStore({
  music: {
    search: (query: string) => [query],
    channelVideos: (channelId: string) => [channelId],
    history: null,
    subscriptions: null,
    feed: null,
    watchLater: null,
    savedPlaylists: null,
    downloads: (videoId: string) => [videoId],
  },
});
