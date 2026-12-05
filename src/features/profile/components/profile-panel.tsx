"use client";

import { useLocale, useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useSetLocale } from "@/features/profile/api/use-set-locale";
import { LOCALES } from "@/lib/i18n/config";

export const ProfilePanel = () => {
  const t = useTranslations();
  const current = useLocale();
  const setLocale = useSetLocale();

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-3 text-sm font-medium">{t("profile.language")}</legend>
      <div className="flex gap-2">
        {LOCALES.map((locale) => (
          <AppButton
            key={locale}
            lang={locale}
            variant={locale === current ? "primary" : "outline"}
            aria-pressed={locale === current}
            disabled={setLocale.isPending}
            onClick={() => {
              setLocale.mutate({ locale });
            }}
          >
            {t(`locales.${locale}`)}
          </AppButton>
        ))}
      </div>
      {setLocale.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t("profile.saveFailed")}
        </p>
      )}
    </fieldset>
  );
};
