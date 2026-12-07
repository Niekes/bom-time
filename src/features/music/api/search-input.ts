import { z } from "zod";

/** YouTube's result pages run dry long before this. */
export const MAX_SEARCH_PAGE = 20;

export const MAX_QUERY_LENGTH = 200;

export const searchInput = z.object({
  q: z.string().trim().min(1).max(MAX_QUERY_LENGTH),
  page: z.coerce.number().int().min(1).max(MAX_SEARCH_PAGE).default(1),
  // Playlist Search; absent searches everything
  type: z.literal("playlist").optional(),
});

/** Search Suggestions start at the second letter. */
export const MIN_SUGGESTED_LENGTH = 2;

export const suggestionsInput = z.object({
  q: z.string().trim().min(MIN_SUGGESTED_LENGTH).max(MAX_QUERY_LENGTH),
});
