import { NextResponse } from "next/server";

import { listSubscriptions } from "@/features/music/server/subscriptions";
import { withUser } from "@/lib/auth/middleware";

/** The channels the signed-in user subscribed to. */
export const GET = withUser(async (_request: Request, _ctx, user) =>
  NextResponse.json(await listSubscriptions(user.id)),
);
