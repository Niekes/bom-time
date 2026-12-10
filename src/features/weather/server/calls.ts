import { sql } from "drizzle-orm";

import { db } from "@/lib/db/drizzle";
import { weatherCalls } from "@/lib/db/schema";

/**
 * The most calls a user makes to each weather service in a day (docs/adr/0029): one every ten
 * minutes all day is 144, so this only stops a fault that keeps calling.
 */
const DAILY_CALLS = 150;

const berlinDay = (now: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(now);

/**
 * Counts one call by the user to the service, or answers false when today's calls are used up.
 * One statement, so two requests at once cannot both take the last call.
 */
export const takeCall = async (
  userId: string,
  service: "openweather" | "openmeteo",
  now = new Date(),
) => {
  const day = berlinDay(now);
  const counted = await db
    .insert(weatherCalls)
    .values({ userId, service, day, count: 1 })
    .onConflictDoUpdate({
      target: [weatherCalls.userId, weatherCalls.service],
      set: {
        day,
        count: sql`case when ${weatherCalls.day} = ${day} then ${weatherCalls.count} + 1 else 1 end`,
      },
      setWhere: sql`${weatherCalls.day} <> ${day} or ${weatherCalls.count} < ${DAILY_CALLS}`,
    })
    .returning({ count: weatherCalls.count });
  return counted.length > 0;
};
