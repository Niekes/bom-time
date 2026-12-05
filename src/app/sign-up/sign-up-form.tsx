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
import { formText } from "@/lib/forms";

// The server reads name and email from the registration context (src/lib/auth/sign-up.ts)
const signUp = (form: FormData) =>
  authClient.passkey
    .addPasskey({
      context: JSON.stringify({ name: formText(form, "name"), email: formText(form, "email") }),
      createSession: true,
    })
    // better-fetch throws (not returns) on network errors, so both paths re-enable the button
    .catch(() => ({ error: {} }));

export const SignUpForm = () => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  const submit = async (form: FormData) => {
    setFailed(false);
    setPending(true);
    const result = await signUp(form);
    if (result.error) {
      setPending(false);
      setFailed(true);
      return;
    }
    queryClient.clear();
    router.push(ROUTES.dashboard);
  };

  return (
    // onSubmit, not action: React resets an action form even when sign-up fails
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
      className="grid gap-4"
    >
      <AppInput label={t("signUp.name")} name="name" required autoComplete="name" />
      <AppInput label={t("signUp.email")} name="email" type="email" required autoComplete="email" />
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("signUp.failed")}
        </p>
      )}
      <AppButton type="submit" disabled={pending}>
        {t("signUp.submit")}
      </AppButton>
      <Link href={ROUTES.signIn} className="text-sm underline">
        {t("signUp.toSignIn")}
      </Link>
    </form>
  );
};
