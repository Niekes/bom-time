"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppInput } from "@/components/app-input";
import { AppPage } from "@/components/app-page";
import { authClient } from "@/lib/auth-client";
import { formText, returnPath } from "@/lib/forms";

const signIn = (form: FormData) =>
  authClient.signIn
    .email({ email: formText(form, "email"), password: formText(form, "password") })
    // better-fetch throws (not returns) on network errors, so both paths re-enable the button
    .catch(() => ({ error: {} }));

const SignInPage = () => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  const submit = async (form: FormData) => {
    setFailed(false);
    setPending(true);
    const result = await signIn(form);
    if (result.error) {
      setPending(false);
      setFailed(true);
      return;
    }
    // cache keys are not per user; drop what an expired session left behind
    queryClient.clear();
    router.push(returnPath(window.location.search));
  };

  return (
    <AppPage title={t("signIn.title")} className="flex max-w-sm flex-col justify-center-safe">
      {/* onSubmit, not action: React resets an action form even when sign-in fails */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit(new FormData(event.currentTarget));
        }}
        className="grid gap-4"
      >
        <AppInput
          label={t("signIn.email")}
          name="email"
          type="email"
          required
          autoComplete="email"
        />
        <AppInput
          label={t("signIn.password")}
          name="password"
          type="password"
          required
          autoComplete="current-password"
        />
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            {t("signIn.failed")}
          </p>
        )}
        <AppButton type="submit" disabled={pending}>
          {t("signIn.submit")}
        </AppButton>
      </form>
    </AppPage>
  );
};

export default SignInPage;
