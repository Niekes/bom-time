import { integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

import { users } from "./auth";

/**
 * How many calls a user made to each weather service today (docs/adr/0021), one row per user and
 * service, reset when the Europe/Lisbon day changes. No place, no time of day.
 */
export const weatherCalls = pgTable(
  "weather_call",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    service: text("service").$type<"openweather" | "openmeteo">().notNull(),
    // The Europe/Lisbon calendar day the count is for, YYYY-MM-DD
    day: text("day").notNull(),
    count: integer("count").notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.service] })],
);
