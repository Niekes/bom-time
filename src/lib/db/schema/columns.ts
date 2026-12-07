import { timestamp } from "drizzle-orm/pg-core";

/** When a row was made and last changed; updated_at follows every update. */
export const timestamps = {
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};
