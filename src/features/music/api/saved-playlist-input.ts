import { z } from "zod";

import { PLAYLIST_ID_ONLY } from "@/features/music/utils/links";

/** The Playlist a route is about, from the URL. */
export const playlistIdParam = z.string().regex(PLAYLIST_ID_ONLY);

/** What saving a Playlist keeps of it, so the user's collection shows it without Invidious. */
export const savedPlaylistInput = z.object({
  title: z.string().max(500),
  author: z.string().max(200),
});

export type SavedPlaylistInput = z.infer<typeof savedPlaylistInput>;
