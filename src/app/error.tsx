"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { AppPage } from "@/components/app-page";

// Server errors are logged by onRequestError in src/instrumentation.ts.
// shortcut: browser errors are not tracked, add Sentry (or similar) before production
const ErrorPage = ({ retry }: { retry: () => void }) => {
  const t = useTranslations();
  return (
    <AppPage title={t("errors.title")}>
      <AppButton onClick={retry}>{t("errors.retry")}</AppButton>
    </AppPage>
  );
};

export default ErrorPage;
