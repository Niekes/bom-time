import { getAuthenticatorName, type PasskeyOptions } from "@better-auth/passkey";
import { APIError } from "better-auth/api";
import { z } from "zod";

import { isHouseholdEmail } from "@/lib/auth/household-email";
import { env } from "@/lib/env";
import { LOCALE_COOKIE, requestLocale } from "@/lib/i18n/config";

type Options = NonNullable<PasskeyOptions["registration"]>;
type Registration = {
  resolveUser: NonNullable<Options["resolveUser"]>;
  afterVerification: NonNullable<Options["afterVerification"]>;
};
type Ctx = Parameters<Registration["resolveUser"]>[0]["ctx"];

const signUpInput = z.object({
  name: z.string().trim().min(1),
  email: z
    .email()
    .transform((email) => email.toLowerCase())
    .refine(isHouseholdEmail),
});

/** Whether visitors may sign up now; the pages hide sign-up while it is closed. */
export const isSignUpOpen = () => env.SIGNUP_ENABLED;

/** The sign-up form travels as the registration's context: JSON with a name and an email. */
const parseSignUp = async (ctx: Ctx, context: string | null | undefined) => {
  if (!isSignUpOpen()) throw new APIError("FORBIDDEN");
  let json: unknown = null;
  try {
    json = JSON.parse(context ?? "");
  } catch {
    // malformed JSON fails the schema below like a missing field
  }
  const parsed = signUpInput.safeParse(json);
  if (!parsed.success) throw new APIError("BAD_REQUEST", { message: "Invalid sign-up" });
  if (await ctx.context.internalAdapter.findUserByEmail(parsed.data.email)) {
    throw new APIError("BAD_REQUEST", { message: "Email taken" });
  }
  return parsed.data;
};

/** Passkey-first sign-up (ADR 0007): a visitor becomes a user by registering a first passkey. */
export const signUpRegistration: Registration = {
  resolveUser: async ({ ctx, context }) => {
    const { name, email } = await parseSignUp(ctx, context);
    // The WebAuthn user handle; the user row gets its own id once the passkey is verified
    return { id: crypto.randomUUID(), name: email, displayName: name };
  },
  // The sign-up form asks for a session (createSession), so this runs in the transaction that stores
  // the passkey and a failed insert leaves no user behind; a cancelled prompt never gets here
  afterVerification: async ({ ctx, context, user, verification }) => {
    // Labels the passkey ("iCloud Keychain"); Apple reports none, and "" leaves it unnamed
    const name = getAuthenticatorName(verification.registrationInfo?.aaguid) ?? "";
    // A signed-in user adding a passkey: the handle is their own id
    if (await ctx.context.internalAdapter.findUserById(user.id)) return { name };
    const input = await parseSignUp(ctx, context);
    const isFirst = (await ctx.context.adapter.count({ model: "user" })) === 0;
    const created = await ctx.context.internalAdapter.createUser(
      {
        ...input,
        emailVerified: false,
        role: isFirst ? "admin" : "member",
        locale: requestLocale(ctx.getCookie(LOCALE_COOKIE), ctx.headers?.get("accept-language")),
      },
      { method: "passkey" },
    );
    return { userId: created.id, name };
  },
};
