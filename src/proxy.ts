import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { ROUTES } from "@/const/routes";
import { auth } from "@/lib/auth";
import { LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS } from "@/lib/i18n/config";

// Pages under /dashboard and /music need a session; API routes check auth themselves (route-auth.test.ts)
export const proxy = async (request: NextRequest) => {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    const signIn = new URL(ROUTES.signIn, request.url);
    signIn.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(signIn);
  }

  // Mirror the stored locale into the cookie (after sign-in, or a change on another device),
  // for this render and the browser
  const { locale } = session.user;
  if (request.cookies.get(LOCALE_COOKIE)?.value === locale) return NextResponse.next();
  request.cookies.set(LOCALE_COOKIE, locale);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(LOCALE_COOKIE, locale, LOCALE_COOKIE_OPTIONS);
  return response;
};

// Keep in step with GUARDED in src/lib/architecture/route-auth.test.ts
export const config = { matcher: ["/dashboard/:path*", "/music/:path*"] };
