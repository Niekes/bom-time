import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";

import { SKIP_CATEGORIES } from "@/const/skip-categories";
import {
  emailSignIn,
  emailSignInDisabledPaths,
  refuseForeignEmail,
} from "@/lib/auth/email-sign-in";
import { signUpRegistration } from "@/lib/auth/sign-up";
import { db } from "@/lib/db/drizzle";
import { accounts, passkeys, rateLimits, sessions, users, verifications } from "@/lib/db/schema";
import { env } from "@/lib/env";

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
      passkey: passkeys,
    },
  }),
  // In memory, each replica would count separately; production only (Better Auth default)
  rateLimit: { storage: "database" },
  // Passkeys, and Email Sign-in by code (ADR 0035); email and password stays off (ADR 0007).
  // Deleting a passkey goes through /api/profile/passkeys/[id], which keeps the last one atomically
  disabledPaths: ["/passkey/delete-passkey", ...emailSignInDisabledPaths],
  hooks: { before: refuseForeignEmail },
  // Set through PUT /api/profile/locale, /theme and /skip-categories, never by sign-up or update-user
  user: {
    additionalFields: {
      locale: { type: "string", defaultValue: "de", input: false },
      theme: { type: "string", defaultValue: "system", input: false },
      skipCategories: { type: "string[]", defaultValue: [...SKIP_CATEGORIES], input: false },
    },
  },
  plugins: [
    admin({ defaultRole: "member" }),
    passkey({
      rpName: "Bom Time",
      // Discoverable, so sign-in needs no email; verified (PIN or biometric), as it is the only factor
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
      registration: { requireSession: false, ...signUpRegistration },
    }),
    emailSignIn,
    nextCookies(),
  ],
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
