import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const { sendMail, createTransport } = vi.hoisted(() => {
  const send = vi.fn<(mail: Record<string, string>) => Promise<void>>();
  return {
    sendMail: send,
    createTransport: vi.fn<(options: object) => object>(() => ({ sendMail: send })),
  };
});
vi.mock("nodemailer", () => ({ createTransport }));
const env: Record<string, string | undefined> = vi.hoisted(() => ({}));
vi.mock("@/lib/env", () => ({ env }));

// The password holds what broke a URL before: it goes to the server as written
const MAIL = {
  SMTP_HOST: "smtp.example.com",
  SMTP_USER: "bomtime@niekes.com",
  SMTP_PASSWORD: "p@ss/w#rd?",
  MAIL_FROM: "Bom Time <bomtime@niekes.com>",
};
const load = async (config: Partial<typeof MAIL> = MAIL) => {
  for (const key of Object.keys(MAIL)) env[key] = config[key as keyof typeof MAIL];
  vi.resetModules();
  return import("./email-sign-in");
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("sending the sign-in code", () => {
  it("mails the code in both languages from the configured sender", async () => {
    const { sendSignInCode } = await load();

    await sendSignInCode({ email: "anna@niekes.com", otp: "123456" });

    expect(createTransport).toHaveBeenCalledWith({
      host: "smtp.example.com",
      port: 465,
      secure: true,
      auth: { user: "bomtime@niekes.com", pass: "p@ss/w#rd?" },
    });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: MAIL.MAIL_FROM, to: "anna@niekes.com" }),
    );
    expect(sendMail.mock.calls[0]?.[0].text?.match(/123456/g)).toHaveLength(2);
  });

  it("prints the code in development when no mail server is set", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const { sendSignInCode } = await load({});

    await sendSignInCode({ email: "anna@niekes.com", otp: "123456" });

    expect(info).toHaveBeenCalledWith(expect.stringContaining("123456"));
  });

  it("starts production without a full mail setting, warns, and fails only the sending", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const info = vi.spyOn(console, "info");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { sendSignInCode } = await load({ ...MAIL, SMTP_PASSWORD: "" });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Email Sign-in is off"));
    await expect(sendSignInCode({ email: "anna@niekes.com", otp: "123456" })).rejects.toThrow(
      "Email Sign-in has no mail server",
    );
    expect(info).not.toHaveBeenCalled();
  });
});

describe("the check before a code is sent", () => {
  const check = async (path: string, body: object) => {
    const { refuseForeignEmail } = await load({});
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
