import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const sendMail = vi.hoisted(() => vi.fn<(mail: Record<string, string>) => Promise<void>>());
vi.mock("nodemailer", () => ({ createTransport: () => ({ sendMail }) }));
const env = vi.hoisted(() => ({ SMTP_URL: "", MAIL_FROM: "Bom Time <bomtime@niekes.com>" }));
vi.mock("@/lib/env", () => ({ env }));

const load = async (smtpUrl: string) => {
  env.SMTP_URL = smtpUrl;
  vi.resetModules();
  return import("./email-sign-in");
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("sending the sign-in code", () => {
  it("mails the code in both languages from the configured sender", async () => {
    const { sendSignInCode } = await load("smtps://u:p@smtp.example.com:465");

    await sendSignInCode({ email: "anna@niekes.com", otp: "123456" });

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: env.MAIL_FROM, to: "anna@niekes.com" }),
    );
    expect(sendMail.mock.calls[0]?.[0].text?.match(/123456/g)).toHaveLength(2);
  });

  it("prints the code in development when no mail server is set", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const { sendSignInCode } = await load("");

    await sendSignInCode({ email: "anna@niekes.com", otp: "123456" });

    expect(info).toHaveBeenCalledWith(expect.stringContaining("123456"));
  });

  it("fails in production when no mail server is set, never printing the code", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const info = vi.spyOn(console, "info");
    const { sendSignInCode } = await load("");

    await expect(sendSignInCode({ email: "anna@niekes.com", otp: "123456" })).rejects.toThrow(
      "SMTP_URL is not set",
    );
    expect(info).not.toHaveBeenCalled();
  });
});

describe("the check before a code is sent", () => {
  const check = async (path: string, body: object) => {
    const { refuseForeignEmail } = await load("");
    return refuseForeignEmail({ path, body } as unknown as Parameters<
      typeof refuseForeignEmail
    >[0]);
  };

  it("lets a sign-in code for the household's domain through", async () => {
    await expect(
      check("/email-otp/send-verification-otp", { email: "Anna@Niekes.com", type: "sign-in" }),
    ).resolves.not.toThrow();
  });

  it("leaves every other path alone", async () => {
    await expect(check("/sign-in/email-otp", { email: "anna@example.com" })).resolves.not.toThrow();
  });
});
