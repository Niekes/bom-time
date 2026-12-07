import { NextResponse } from "next/server";

import { localeInput } from "@/features/profile/api/locale-input";
import { setUserLocale } from "@/features/profile/server/locale";
import { parseBody, withUser } from "@/lib/auth/middleware";
import { LOCALE_COOKIE } from "@/lib/i18n/config";
import { PREFERENCE_COOKIE_OPTIONS } from "@/lib/preference-cookie";

export const PUT = withUser(async (request: Request, _ctx, user) => {
  const body = await parseBody(request, localeInput);
  if (!body.ok) return body.response;
  await setUserLocale(user.id, body.data.locale);
  const response = NextResponse.json(body.data);
  response.cookies.set(LOCALE_COOKIE, body.data.locale, PREFERENCE_COOKIE_OPTIONS);
  return response;
});
