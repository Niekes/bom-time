import { z } from "zod";

const envSchema = z
  .object({
    POSTGRES_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    // Internal URL; Invidious is never reachable from outside (ADR 0006)
    INVIDIOUS_URL: z.url(),
    // Proxy for the app's own YouTube stream requests: the companion's, since a stream is signed
    // for the IP that fetched it (ADR 0024). Empty: direct.
    YOUTUBE_PROXY: z.url().or(z.literal("")).optional(),
    SPONSORBLOCK_URL: z.url().default("https://sponsor.ajay.app"),
    TRUSTED_PROXIES: z.string().optional(),
    // Immich, both users' API keys, comma-separated, and the Photo Album's id, for the Photo of the
    // Day (ADR 0030, 0034) and Recipe Pictures (ADR 0033). Without all three, Home has no Photo of
    // the Day; production's compose passes them empty when unset.
    IMMICH_URL: z.url().or(z.literal("")).optional(),
    IMMICH_API_KEYS: z.string().optional(),
    IMMICH_ALBUM_ID: z.uuid().or(z.literal("")).optional(),
    // OpenWeather's key for both users' Weather (ADR 0031). Without it, Home has no Weather;
    // production's compose passes it empty when unset.
    WEATHER_API_KEY: z.string().optional(),
    // Email Sign-in's mail server as one URL (smtps://user:password@host:465) and its sender
    // (ADR 0035). Without it, development prints the code in the terminal; production fails to send.
    SMTP_URL: z.url().or(z.literal("")).optional(),
    MAIL_FROM: z.string().optional(),
    // Sign-up is closed unless this is "true" (ADR 0007)
    SIGNUP_ENABLED: z.stringbool().default(false),
  })
  .refine((env) => !env.SMTP_URL || env.MAIL_FROM, {
    message: "MAIL_FROM is required with SMTP_URL",
    path: ["MAIL_FROM"],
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
