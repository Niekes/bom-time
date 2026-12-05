import { index, pgTable, primaryKey, real, text, timestamp } from "drizzle-orm/pg-core";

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
