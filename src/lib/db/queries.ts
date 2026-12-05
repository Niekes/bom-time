import { headers } from "next/headers";

import { auth } from "@/lib/auth";

/** The signed-in user, or null. Every API route handler starts with this (see route-auth.test.ts). */
export const getUser = async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  // session.user is read fresh from the DB (role, ban) only while cookieCache is off in auth.ts
  return session?.user ?? null;
};
