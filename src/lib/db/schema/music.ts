import { index, integer, pgTable, primaryKey, real, text } from "drizzle-orm/pg-core";

import { users } from "./auth";
import { timestamps } from "./columns";

/** A user's Progress in a video (glossary), with a snapshot for their history. */
export const progress = pgTable(
  "progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    videoId: text("video_id").notNull(),
    // Seconds
    position: real("position").notNull(),
    duration: real("duration").notNull(),
    // Snapshot, so the history shows the video without asking Invidious
    title: text("title").notNull(),
    author: text("author").notNull(),
    authorId: text("author_id").notNull(),
    // updated_at is when the user last watched
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.videoId] }),
    index("progress_user_updated_idx").on(table.userId, table.updatedAt),
  ],
);

/** A user's Favourites (glossary; the table and code keep the old names, ADR 0019), with a snapshot so the list needs no Invidious call. */
export const savedVideos = pgTable(
  "watch_later",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    videoId: text("video_id").notNull(),
    title: text("title").notNull(),
    author: text("author").notNull(),
    authorId: text("author_id").notNull(),
    lengthSeconds: integer("length_seconds").notNull(),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.userId, table.videoId] })],
);

/** A Playlist the user saved (glossary: Saved Playlist), with its title and owner then. */
export const savedPlaylists = pgTable(
  "saved_playlist",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    playlistId: text("playlist_id").notNull(),
    title: text("title").notNull(),
    author: text("author").notNull(),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.userId, table.playlistId] })],
);

/**
 * A video's Cover (glossary, docs/adr/0022), shared by every user: the record artwork's address,
 * or null when none was found, which is asked again after 30 days.
 */
export const covers = pgTable("cover", {
  videoId: text("video_id").primaryKey(),
  url: text("url"),
  ...timestamps,
});
