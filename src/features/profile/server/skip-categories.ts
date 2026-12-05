import { eq } from "drizzle-orm";

import type { SkipCategory } from "@/const/skip-categories";
import { db } from "@/lib/db/drizzle";
import { users } from "@/lib/db/schema";

export const setSkipCategories = async (userId: string, skipCategories: SkipCategory[]) => {
  await db.update(users).set({ skipCategories }).where(eq(users.id, userId));
};
