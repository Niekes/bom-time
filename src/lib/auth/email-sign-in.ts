import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";
import { createTransport } from "nodemailer";

import { isHouseholdEmail } from "@/lib/auth/household-email";
import { env } from "@/lib/env";
import { de } from "@/lib/i18n/messages/de";
import { pt } from "@/lib/i18n/messages/pt";

const SEND_CODE = "/email-otp/send-verification-otp";

/** The plugin's other ways (password reset, email change, verification) stay closed (ADR 0035). */
export const emailSignInDisabledPaths = [
  "/email-otp/check-verification-otp",
  "/email-otp/verify-email",
  "/email-otp/request-password-reset",
  "/forget-password/email-otp",
  "/email-otp/reset-password",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
];

/** Codes go out only for signing in, and only to the household's domain, refused openly otherwise. */
export const refuseForeignEmail = createAuthMiddleware((ctx) => {
  if (ctx.path !== SEND_CODE) return Promise.resolve();
  const body = ctx.body as { type?: unknown; email?: unknown } | undefined;
  if (body?.type !== "sign-in") throw new APIError("BAD_REQUEST", { message: "Invalid OTP type" });
  if (typeof body.email !== "string" || !isHouseholdEmail(body.email)) {
    throw new APIError("BAD_REQUEST", { message: "Foreign email" });
  }
  return Promise.resolve();
});

const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASSWORD: pass, MAIL_FROM: from } = env;
// Port 465, encrypted from the first byte, as Hostinger offers it
const mailer =
  host && user && pass && from
    ? createTransport({ host, port: 465, secure: true, auth: { user, pass } })
    : null;
// A missing mail setting turns off Email Sign-in only, never the whole app
if (!mailer && process.env.NODE_ENV === "production") {
  console.warn("Email Sign-in is off: set SMTP_HOST, SMTP_USER, SMTP_PASSWORD and MAIL_FROM");
}

/** One mail in both languages: the code arrives before anyone is signed in. */
export const sendSignInCode = async ({ email, otp }: { email: string; otp: string }) => {
  if (!mailer) {
    if (process.env.NODE_ENV === "production") throw new Error("Email Sign-in has no mail server");
    // Development without a mail server: the code shows in the terminal
    console.info(`Sign-in code for ${email}: ${otp}`);
    return;
  }
  await mailer.sendMail({
    from,
    to: email,
    subject: `${de.signIn.mailSubject} · ${pt.signIn.mailSubject}`,
    text: `${de.signIn.mailText} ${otp}\n\n${pt.signIn.mailText} ${otp}\n`,
  });
};

/** Email Sign-in (ADR 0035): a 6-digit code for an existing user, valid 5 minutes, 3 tries. */
export const emailSignIn = emailOTP({
  disableSignUp: true,
  storeOTP: "hashed",
  sendVerificationOTP: sendSignInCode,
});
