import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { ROUTES } from "@/const/routes";
import { auth } from "@/lib/auth";
import { LOCALE_COOKIE } from "@/lib/i18n/config";
import { PREFERENCE_COOKIE_OPTIONS } from "@/lib/preference-cookie";
import { THEME_COOKIE } from "@/lib/theme";

// Pages under /dashboard and /music need a session; API routes check auth themselves (route-auth.test.ts)
export const proxy = async (request: NextRequest) => {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    const signIn = new URL(ROUTES.signIn, request.url);
    signIn.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(signIn);
  }

  // Mirror the stored locale and theme into their cookies (after sign-in, or a change on another
  // device), for this render and the browser
  const stale = (
    [
      [LOCALE_COOKIE, session.user.locale],
      [THEME_COOKIE, session.user.theme],
    ] as const
  ).filter(([name, value]) => request.cookies.get(name)?.value !== value);
  if (stale.length === 0) return NextResponse.next();
  for (const [name, value] of stale) request.cookies.set(name, value);
  const response = NextResponse.next({ request: { headers: request.headers } });
  for (const [name, value] of stale) response.cookies.set(name, value, PREFERENCE_COOKIE_OPTIONS);
  return response;
};

// Keep in step with GUARDED in src/lib/architecture/route-auth.test.ts
export const config = { matcher: ["/dashboard/:path*", "/music/:path*"] };
