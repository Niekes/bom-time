import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";

import { db } from "@/lib/db/drizzle";
import { accounts, rateLimits, sessions, users, verifications } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { DEFAULT_LOCALE } from "@/lib/i18n/config";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications,
      rateLimit: rateLimits,
    },
  }),
  // In memory, each replica would count separately; production only (Better Auth default)
  rateLimit: { storage: "database" },
  // Accounts come from scripts/seed.ts only
  emailAndPassword: { enabled: true, disableSignUp: true },
  // Set through PUT /api/profile/locale, never by the sign-up or update-user endpoints
  user: {
    additionalFields: { locale: { type: "string", defaultValue: DEFAULT_LOCALE, input: false } },
  },
  plugins: [admin({ defaultRole: "member" }), nextCookies()],
  // Rate limits key on the client IP from X-Forwarded-For. A header holding a chain of IPs
  // (several proxies, or a client-forged entry) only resolves with the outer proxies trusted
  advanced: {
    ipAddress: {
      trustedProxies:
        env.TRUSTED_PROXIES?.split(",")
          .map((ip) => ip.trim())
          .filter(Boolean) ?? [],
    },
  },
});
