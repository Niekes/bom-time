import { NextResponse } from "next/server";

import { skipCategoriesInput } from "@/features/profile/api/skip-categories-input";
import { setSkipCategories } from "@/features/profile/server/skip-categories";
import { parseBody, withUser } from "@/lib/auth/middleware";

export const PUT = withUser(async (request: Request, _ctx, user) => {
  const body = await parseBody(request, skipCategoriesInput);
  if (!body.ok) return body.response;
  await setSkipCategories(user.id, body.data.skipCategories);
  return NextResponse.json(body.data);
});
