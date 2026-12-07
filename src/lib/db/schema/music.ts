import {
  type AnyPgColumn,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  text,
  uuid,
} from "drizzle-orm/pg-core";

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
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.userId, table.channelId] })],
);

/**
 * A Folder in a user's Library (glossary), inside another one or, with no parent, at the top.
 * Deleting one moves what it held up a level on the server; set null is only the fallback (ADR 0016).
 */
export const folders = pgTable(
  "music_folder",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => folders.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    ...timestamps,
  },
  (table) => [index("music_folder_user_parent_idx").on(table.userId, table.parentId)],
);

// The Folder a saved item is in; none for the top of the Library (ADR 0016)
const folderId = () => uuid("folder_id").references(() => folders.id, { onDelete: "set null" });

/** A user's Saved Videos (glossary; the table keeps its old name, ADR 0016), with a snapshot so the list needs no Invidious call. */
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
    folderId: folderId(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.videoId] }),
    index("watch_later_user_folder_idx").on(table.userId, table.folderId),
  ],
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
    folderId: folderId(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.playlistId] }),
    index("saved_playlist_user_folder_idx").on(table.userId, table.folderId),
  ],
);
