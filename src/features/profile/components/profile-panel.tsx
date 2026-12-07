"use client";

import { useLocale, useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { useSetPreference } from "@/features/profile/api/use-set-preference";
import { ThemeList } from "@/features/profile/components/theme-list";
import { LOCALES } from "@/lib/i18n/config";
import type { Theme } from "@/lib/theme";

/** The user's Language and Theme. */
export const ProfilePanel = ({ theme }: { theme: Theme }) => {
  const t = useTranslations();
  const current = useLocale();
  const setLocale = useSetPreference("locale");

  return (
    <>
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
      <ThemeList initial={theme} />
    </>
  );
};
