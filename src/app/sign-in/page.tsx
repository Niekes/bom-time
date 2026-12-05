import { useTranslations } from "next-intl";

import { SignInForm } from "@/app/sign-in/sign-in-form";
import { AppPage } from "@/components/app-page";
import { isSignUpOpen } from "@/lib/auth/sign-up";

const SignInPage = () => {
  const t = useTranslations();
  return (
    <AppPage title={t("signIn.title")} className="flex max-w-sm flex-col justify-center-safe">
      <SignInForm signUpOpen={isSignUpOpen()} />
    </AppPage>
  );
};

export default SignInPage;
