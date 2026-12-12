"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppInput } from "@/components/app-input";
import { ROUTES } from "@/const/routes";
import { authClient } from "@/lib/auth-client";
import { formText, returnPath } from "@/lib/forms";

type Result = { error: { message?: string | undefined } | null };
type Run = (request: () => Promise<Result>, onDone: () => void) => Promise<void>;
// better-fetch throws (not returns) on network errors, so both paths re-enable the button
const settle = (request: Promise<Result>): Promise<Result> => request.catch(() => ({ error: {} }));

/** The email first, then the code mailed to it. */
const EmailField = ({ asksForCode }: { asksForCode: boolean }) => {
  const t = useTranslations();
  return asksForCode ? (
    <>
      <p className="text-sm">{t("signIn.codeSent")}</p>
      <AppInput
        label={t("signIn.code")}
        name="code"
        required
        inputMode="numeric"
        pattern="\d{6}"
        maxLength={6}
        autoComplete="one-time-code"
      />
    </>
  ) : (
    <AppInput label={t("signIn.email")} name="email" type="email" required autoComplete="email" />
  );
};

type EmailSignInProps = { pending: boolean; run: Run; signedIn: () => void };

/** Email Sign-in (ADR 0035): a button, then the email, then the code mailed to it. */
const EmailSignIn = ({ pending, run, signedIn }: EmailSignInProps) => {
  const t = useTranslations();
  // null: not chosen; "": asking for the email; an address: asking for its code
  const [email, setEmail] = useState<string | null>(null);
  if (email === null) {
    return (
      <AppButton
        variant="ghost"
        onClick={() => {
          setEmail("");
        }}
      >
        {t("signIn.withEmail")}
      </AppButton>
    );
  }
  const submit = (form: FormData) => {
    if (email)
      return run(
        () => authClient.signIn.emailOtp({ email, otp: formText(form, "code") }),
        signedIn,
      );
    const address = formText(form, "email");
    return run(
      () => authClient.emailOtp.sendVerificationOtp({ email: address, type: "sign-in" }),
      () => {
        setEmail(address);
      },
    );
  };
  return (
    // onSubmit, not action: React resets an action form even when the request fails
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
      className="grid gap-4"
    >
      <EmailField asksForCode={email !== ""} />
      <AppButton type="submit" variant="secondary" disabled={pending}>
        {t(email ? "signIn.submitCode" : "signIn.sendCode")}
      </AppButton>
    </form>
  );
};

/** Passkey first; Email Sign-in underneath for devices without one. */
export const SignInForm = ({ signUpOpen }: { signUpOpen: boolean }) => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<"failed" | "foreignEmail" | null>(null);
  const [pending, setPending] = useState(false);

  const run: Run = async (request, onDone) => {
    setError(null);
    setPending(true);
    const result = await settle(request());
    setPending(false);
    if (result.error) {
      // The server refuses an address off the household's domain by name (ADR 0035)
      setError(result.error.message === "Foreign email" ? "foreignEmail" : "failed");
      return;
    }
    onDone();
  };

  const signedIn = () => {
    // Keeps the buttons disabled until the next page is there, so a double click signs in once
    setPending(true);
    // cache keys are not per user; drop what an expired session left behind
    queryClient.clear();
    router.push(returnPath(window.location.search));
  };

  return (
    <div className="grid gap-4">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(`signIn.${error}`)}
        </p>
      )}
      <AppButton
        disabled={pending}
        onClick={() => {
          void run(() => authClient.signIn.passkey(), signedIn);
        }}
      >
        {t("signIn.submit")}
      </AppButton>
      <EmailSignIn pending={pending} run={run} signedIn={signedIn} />
      {signUpOpen && (
        <Link href={ROUTES.signUp} className="text-sm underline">
          {t("signIn.toSignUp")}
        </Link>
      )}
    </div>
  );
};
