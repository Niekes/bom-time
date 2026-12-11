"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { AppChoiceList } from "@/components/app-choice-list";
import { PROFILE_SECTIONS } from "@/const/routes";
import { useSetPreference } from "@/features/profile/api/use-set-preference";
import { ThemeList } from "@/features/profile/components/theme-list";
import { LOCALES } from "@/lib/i18n/config";
import type { Theme } from "@/lib/theme";

/** The user's Language and Theme, each saved on tap and taken back if saving fails. */
export const ProfilePanel = ({ theme }: { theme: Theme }) => {
  const t = useTranslations();
  const current = useLocale();
  const [chosen, setChosen] = useState(current);
  const setLocale = useSetPreference("locale");

  return (
    <>
      <AppChoiceList
        id={PROFILE_SECTIONS.language}
        legend={t("profile.language")}
        // Each name in its own language, so a screen reader says it right
        options={LOCALES.map((locale) => ({
          value: locale,
          label: t(`locales.${locale}`),
          lang: locale,
        }))}
        checked={[chosen]}
        onChange={(locale) => {
          // One save at a time, so a failed one always takes its tap back
          if (setLocale.isPending) return;
          setChosen(locale);
          setLocale.mutate(
            { locale },
            {
              onError: () => {
                setChosen(current);
              },
            },
          );
        }}
      />
      {setLocale.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t("profile.saveFailed")}
        </p>
      )}
      <ThemeList initial={theme} />
    </>
  );
};
