import { db } from "@/lib/db/drizzle";
import { users } from "@/lib/db/schema";

export const listUsers = () =>
  db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .orderBy(users.email);
