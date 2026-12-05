import { index, integer, pgTable, primaryKey, real, text, timestamp } from "drizzle-orm/pg-core";

import { users } from "./auth";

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
    // Last watched
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.videoId] }),
    index("progress_user_updated_idx").on(table.userId, table.updatedAt),
  ],
);

/** A channel the user subscribed to (glossary: Subscription), with its name and avatar then. */
export const subscriptions = pgTable(
  "subscription",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channelId: text("channel_id").notNull(),
    name: text("name").notNull(),
    // A path on the stream proxy (ADR 0006)
    thumbnail: text("thumbnail"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.channelId] })],
);

/** A user's Watch Later list (glossary), with a snapshot so the list needs no Invidious call. */
export const watchLater = pgTable(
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
    createdAt: timestamp("created_at").defaultNow().notNull(),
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
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.playlistId] })],
);
