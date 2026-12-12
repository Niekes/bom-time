"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { ROUTES } from "@/const/routes";
import { authClient } from "@/lib/auth-client";
import { returnPath } from "@/lib/forms";

// better-fetch throws (not returns) on network errors, so both paths re-enable the button
const signIn = () => authClient.signIn.passkey().catch(() => ({ error: {} }));

export const SignInForm = ({ signUpOpen }: { signUpOpen: boolean }) => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setFailed(false);
    setPending(true);
    const result = await signIn();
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
    <div className="grid gap-4">
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("signIn.failed")}
        </p>
      )}
      <AppButton
        disabled={pending}
        onClick={() => {
          void submit();
        }}
      >
        {t("signIn.submit")}
      </AppButton>
      {signUpOpen && (
        <Link href={ROUTES.signUp} className="text-sm underline">
          {t("signIn.toSignUp")}
        </Link>
      )}
    </div>
  );
};
