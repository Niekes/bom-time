import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";

import { SignUpForm } from "@/app/sign-up/sign-up-form";
import { AppPage } from "@/components/app-page";
import { isSignUpOpen } from "@/lib/auth/sign-up";

// Closed sign-up looks like no sign-up at all (ADR 0006); the server refuses it either way
const SignUpPage = () => {
  const t = useTranslations();
  if (!isSignUpOpen()) notFound();
  return (
    <AppPage title={t("signUp.title")} className="flex max-w-sm flex-col justify-center-safe">
      <SignUpForm />
    </AppPage>
  );
};

export default SignUpPage;
