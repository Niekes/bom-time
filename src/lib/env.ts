import { z } from "zod";

const envSchema = z.object({
  POSTGRES_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  // Internal URL; Invidious is never reachable from outside (ADR 0006)
  INVIDIOUS_URL: z.url(),
  // Proxy for the app's own YouTube stream requests: the companion's, since a stream is signed
  // for the IP that fetched it (ADR 0024). Empty: direct.
  YOUTUBE_PROXY: z.url().or(z.literal("")).optional(),
  // Recipe Pictures (docs/adr/0027): Immich in the tailnet, reached through the home-exit sidecar's
  // proxy in production. Any unset: recipes show a placeholder.
  IMMICH_URL: z.url().or(z.literal("")).optional(),
  IMMICH_API_KEY: z.string().optional(),
  IMMICH_PROXY: z.url().or(z.literal("")).optional(),
  SPONSORBLOCK_URL: z.url().default("https://sponsor.ajay.app"),
  TRUSTED_PROXIES: z.string().optional(),
  // Sign-up is closed unless this is "true" (ADR 0007)
  SIGNUP_ENABLED: z.stringbool().default(false),
});

type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const message = `Invalid environment, check .env:\n${z.prettifyError(parsed.error)}`;
  // A running production server must not start with a weak secret or a broken database URL
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    throw new Error(message);
  }
  // Without this, a missing .env surfaces later as a confusing DB or auth error
  if (process.env.NODE_ENV === "development") console.warn(message);
}

// `next build` and tests run without a real .env, so there an invalid env falls back to the raw values
export const env: Env = parsed.success ? parsed.data : (process.env as unknown as Env);
