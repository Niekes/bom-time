import { NextResponse } from "next/server";

import { deletePasskey } from "@/features/profile/server/passkeys";
import { withUser } from "@/lib/auth/middleware";

// Replaces Better Auth's delete endpoint (disabled in src/lib/auth.ts), which cannot keep the last passkey atomically
export const DELETE = withUser(
  async (_request: Request, { params }: { params: Promise<{ id: string }> }, user) => {
    const result = await deletePasskey(user.id, (await params).id);
    if (result.ok) return NextResponse.json({ ok: true });
    return result.reason === "last"
      ? NextResponse.json({ error: "Last passkey" }, { status: 409 })
      : NextResponse.json({ error: "Not found" }, { status: 404 });
  },
);
