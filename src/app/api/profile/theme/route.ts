import { NextResponse } from "next/server";

import { themeInput } from "@/features/profile/api/theme-input";
import { setUserTheme } from "@/features/profile/server/theme";
import { parseBody, withUser } from "@/lib/auth/middleware";
import { PREFERENCE_COOKIE_OPTIONS } from "@/lib/preference-cookie";
import { THEME_COOKIE } from "@/lib/theme";

export const PUT = withUser(async (request: Request, _ctx, user) => {
  const body = await parseBody(request, themeInput);
  if (!body.ok) return body.response;
  await setUserTheme(user.id, body.data.theme);
  const response = NextResponse.json(body.data);
  response.cookies.set(THEME_COOKIE, body.data.theme, PREFERENCE_COOKIE_OPTIONS);
  return response;
});
