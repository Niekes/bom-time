import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const VALID = {
  POSTGRES_URL: "postgres://app@localhost:5432/app",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  INVIDIOUS_URL: "http://invidious:3000",
  SPONSORBLOCK_URL: "https://sponsor.example",
};

const loadEnv = async (vars: Record<string, string | undefined>) => {
  for (const [name, value] of Object.entries(vars)) vi.stubEnv(name, value);
  vi.resetModules();
  return (await import("@/lib/env")).env;
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("env", () => {
  it("returns only the parsed variables when the environment is valid", async () => {
    expect(await loadEnv(VALID)).toEqual({ ...VALID, SIGNUP_ENABLED: false });
  });

  it("opens sign-up only when SIGNUP_ENABLED is true", async () => {
    expect((await loadEnv({ ...VALID, SIGNUP_ENABLED: "true" })).SIGNUP_ENABLED).toBe(true);
  });

  it("defaults SponsorBlock to the public instance", async () => {
    expect((await loadEnv({ ...VALID, SPONSORBLOCK_URL: undefined })).SPONSORBLOCK_URL).toBe(
      "https://sponsor.ajay.app",
    );
  });

  it("throws and names the invalid variable when a production server starts", async () => {
    await expect(
      loadEnv({ ...VALID, BETTER_AUTH_SECRET: "short", NODE_ENV: "production" }),
    ).rejects.toThrow("BETTER_AUTH_SECRET");
  });

  it("refuses to start production with a mail server but no sender", async () => {
    await expect(
      loadEnv({ ...VALID, SMTP_URL: "smtps://u:p@smtp.example.com:465", NODE_ENV: "production" }),
    ).rejects.toThrow("MAIL_FROM");
  });

  it("falls back to the raw environment, silently, during next build", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const env = await loadEnv({
      ...VALID,
      BETTER_AUTH_SECRET: "short",
      NODE_ENV: "production",
      NEXT_PHASE: "phase-production-build",
    });

    expect(env.BETTER_AUTH_SECRET).toBe("short");
    expect(warn).not.toHaveBeenCalled();
  });

  it("refuses to start production without Invidious", async () => {
    await expect(
      loadEnv({ ...VALID, INVIDIOUS_URL: undefined, NODE_ENV: "production" }),
    ).rejects.toThrow("INVIDIOUS_URL");
  });

  it("names the invalid variable during next dev, so a missing .env is not a mystery", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await loadEnv({ ...VALID, POSTGRES_URL: undefined, NODE_ENV: "development" });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("POSTGRES_URL"));
  });
});

describe("env from production's compose", () => {
  it("starts without Immich or a Weather key, as production's compose passes them empty", async () => {
    const env = await loadEnv({
      ...VALID,
      IMMICH_URL: "",
      IMMICH_API_KEYS: "",
      IMMICH_ALBUM_ID: "",
      WEATHER_API_KEY: "",
      NODE_ENV: "production",
    });

    expect(env.IMMICH_URL).toBe("");
    expect(env.WEATHER_API_KEY).toBe("");
  });
});
