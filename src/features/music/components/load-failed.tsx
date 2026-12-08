"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";

/** Why a list did not load, with a button to load it again: an installed app has no reload button. */
export const LoadFailed = ({
  message,
  retry,
}: {
  message: string;
  retry: () => Promise<unknown>;
}) => {
  const t = useTranslations();
  return (
    <div className="grid justify-items-start gap-3">
      <p role="alert">{message}</p>
      <AppButton
        variant="outline"
        onClick={() => {
          void retry();
        }}
      >
        {t("errors.retry")}
      </AppButton>
    </div>
  );
};
