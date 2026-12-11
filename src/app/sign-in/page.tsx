import Image from "next/image";
import { useTranslations } from "next-intl";

import { SignInForm } from "@/app/sign-in/sign-in-form";
import { AppPage } from "@/components/app-page";
import { isSignUpOpen } from "@/lib/auth/sign-up";

const SignInPage = () => {
  const t = useTranslations();
  return (
    // No visible title (null): the logo and the motto stand in for it
    <AppPage title={null} className="flex max-w-sm flex-col justify-center-safe">
      <h1 className="sr-only">{t("signIn.title")}</h1>
      <div className="mb-8 grid justify-items-center gap-3">
        {/* The home-screen icon, its corners rounded as iOS rounds them. Decorative: the motto names
            the app. The page's largest picture, so never lazy */}
        <Image
          src="/icon.svg"
          alt=""
          width={128}
          height={128}
          loading="eager"
          fetchPriority="high"
          className="rounded-[22%]"
        />
        <p className="text-center text-lg font-semibold">{t("signIn.motto")}</p>
      </div>
      <SignInForm signUpOpen={isSignUpOpen()} />
    </AppPage>
  );
};

export default SignInPage;
