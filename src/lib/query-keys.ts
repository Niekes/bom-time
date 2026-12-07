import { createQueryKeyStore } from "@lukemorales/query-key-factory";

/** Every TanStack Query key in the app (docs/conventions.md). */
export const queryKeys = createQueryKeyStore({
  music: {
    search: (query: string, type?: "playlist") => [query, type],
    suggestions: (query: string) => [query],
    channelVideos: (channelId: string) => [channelId],
    history: null,
    savedVideos: null,
    savedPlaylists: null,
    // The phone's storage estimate, read again whenever the number of Local Copies changes
    storage: (localCopies: number) => [localCopies],
  },
  // The server's Build, shown on Profile
  profile: { version: null },
  // The Weather where the phone is now; the coordinates are read inside the query
  weather: { current: null },
});
