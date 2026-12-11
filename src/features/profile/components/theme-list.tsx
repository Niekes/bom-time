"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppChoiceList } from "@/components/app-choice-list";
import { PROFILE_SECTIONS } from "@/const/routes";
import { useSetPreference } from "@/features/profile/api/use-set-preference";
import { type Theme, THEMES } from "@/lib/theme";

/** The user's Theme: System, Light or Dark, saved on tap and taken back if saving fails. */
export const ThemeList = ({ initial }: { initial: Theme }) => {
  const t = useTranslations();
  const [chosen, setChosen] = useState(initial);
  const save = useSetPreference("theme");

  return (
    <div className="mt-8">
      <AppChoiceList
        id={PROFILE_SECTIONS.theme}
        legend={t("profile.theme")}
        options={THEMES.map((theme) => ({ value: theme, label: t(`profile.themes.${theme}`) }))}
        checked={[chosen]}
        onChange={(theme) => {
          const previous = chosen;
          setChosen(theme);
          save.mutate(
            { theme },
            {
              onError: () => {
                setChosen(previous);
              },
            },
          );
        }}
      />
      {save.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t("profile.themeFailed")}
        </p>
      )}
    </div>
  );
};
