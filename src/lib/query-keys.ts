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
  // Every Recipe's title in a Language, for the Voice Command
  recipes: { list: (locale: string) => [locale] },
  // The server's Build, shown on Profile
  profile: { version: null },
  // The Weather where the phone is; keyed by the phone's saved reading, which the query reads
  weather: { current: (saved: object) => [saved] },
});
