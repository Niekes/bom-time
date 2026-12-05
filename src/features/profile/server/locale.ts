import { eq } from "drizzle-orm";

import { db } from "@/lib/db/drizzle";
import { users } from "@/lib/db/schema";
import type { Locale } from "@/lib/i18n/config";

export const setUserLocale = async (userId: string, locale: Locale) => {
  await db.update(users).set({ locale }).where(eq(users.id, userId));
};
