import { afterAll, describe, expect, it, vi } from "vite-plus/test";

vi.mock("@/lib/db/drizzle", () => ({ db: {} }));
// Set before the module loads, so the real env module reads them
vi.stubEnv("BETTER_AUTH_URL", "http://localhost:3000");
vi.stubEnv("BETTER_AUTH_SECRET", "x".repeat(32));
vi.stubEnv("TRUSTED_PROXIES", "203.0.113.0/24, 198.51.100.7,");

const { auth } = await import("./auth");
const { authClient } = await import("./auth-client");

afterAll(() => {
  vi.unstubAllEnvs();
});

describe("auth", () => {
  it("signs in only with verified, discoverable passkeys and loads the admin plugin", () => {
    expect("emailAndPassword" in auth.options).toBe(false);
    expect(auth.options.disabledPaths).toContain("/passkey/delete-passkey");
    expect(auth.options.plugins[1].options?.authenticatorSelection).toEqual({
      residentKey: "required",
      userVerification: "required",
    });
    expect(auth.options.plugins.map((plugin) => plugin.id)).toEqual([
      "admin",
      "passkey",
      "email-otp",
      "next-cookies",
    ]);
  });

  it("stores a locale per user that only the locale route sets", () => {
    expect(auth.options.user.additionalFields.locale).toEqual({
      type: "string",
      defaultValue: "de",
      input: false,
    });
  });

  it("keeps rate-limit counters in the database so all replicas share them", () => {
    expect(auth.options.rateLimit).toEqual({ storage: "database" });
  });

  it("reads the rate-limit client IP through the proxies named in TRUSTED_PROXIES", () => {
    expect(auth.options.advanced.ipAddress.trustedProxies).toEqual([
      "203.0.113.0/24",
      "198.51.100.7",
    ]);
  });

  it("trusts no proxy when TRUSTED_PROXIES is unset", async () => {
    vi.stubEnv("TRUSTED_PROXIES", undefined);
    vi.resetModules();
    const fresh = await import("./auth");

    expect(fresh.auth.options.advanced.ipAddress.trustedProxies).toEqual([]);
  });

  it("gives the client the admin, passkey and email plugins' actions", () => {
    expect(typeof authClient.admin.listUsers).toBe("function");
    expect(typeof authClient.signIn.passkey).toBe("function");
    expect(typeof authClient.signIn.emailOtp).toBe("function");
  });
});

describe("auth's Email Sign-in", () => {
  it("opens only the sign-in code of the email plugin, never sign-up, reset or email change", () => {
    expect(auth.options.disabledPaths).toEqual(
      expect.arrayContaining([
        "/email-otp/verify-email",
        "/email-otp/reset-password",
        "/email-otp/change-email",
      ]),
    );
    expect(auth.options.plugins[2].options).toMatchObject({
      disableSignUp: true,
      storeOTP: "hashed",
    });
  });

  it.each([
    [{ email: "anna@example.com", type: "sign-in" }, "Foreign email"],
    [{ email: "anna@niekes.com.evil.com", type: "sign-in" }, "Foreign email"],
    [{ email: "anna@niekes.com", type: "forget-password" }, "Invalid OTP type"],
  ] as const)("refuses a code for %j before anything is looked up", async (body, message) => {
    await expect(auth.api.sendVerificationOTP({ body })).rejects.toMatchObject({
      statusCode: 400,
      body: { message },
    });
  });
});
