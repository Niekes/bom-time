import { eq } from "drizzle-orm";

import { db } from "@/lib/db/drizzle";
import { users } from "@/lib/db/schema";
import type { Theme } from "@/lib/theme";

export const setUserTheme = async (userId: string, theme: Theme) => {
  await db.update(users).set({ theme }).where(eq(users.id, userId));
};
