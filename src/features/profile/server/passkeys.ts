import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db/drizzle";
import { passkeys, users } from "@/lib/db/schema";

/** Deletes one of the user's passkeys, but never their last one (ADR 0006). */
export const deletePasskey = (userId: string, passkeyId: string) =>
  db.transaction(async (tx) => {
    // Locks the user's row, so two deletes at once cannot both see a second passkey
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    if ((await tx.$count(passkeys, eq(passkeys.userId, userId))) <= 1) {
      return { ok: false, reason: "last" } as const;
    }
    const deleted = await tx
      .delete(passkeys)
      .where(and(eq(passkeys.id, passkeyId), eq(passkeys.userId, userId)))
      .returning({ id: passkeys.id });
    return deleted.length > 0
      ? ({ ok: true } as const)
      : ({ ok: false, reason: "missing" } as const);
  });
