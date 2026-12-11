"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppChoiceList } from "@/components/app-choice-list";
import { SKIP_CATEGORIES, type SkipCategory } from "@/const/skip-categories";
import { useSetPreference } from "@/features/profile/api/use-set-preference";

/** The Skip Segment kinds Music skips for the user, one checkbox each, saved on change. */
export const SkipCategoriesList = ({ initial }: { initial: readonly string[] }) => {
  const t = useTranslations();
  const [chosen, setChosen] = useState(() => SKIP_CATEGORIES.filter((k) => initial.includes(k)));
  const save = useSetPreference("skip-categories");

  const toggle = (kind: SkipCategory, on: boolean) => {
    const previous = chosen;
    const next = SKIP_CATEGORIES.filter((k) => (k === kind ? on : chosen.includes(k)));
    setChosen(next);
    save.mutate(
      { skipCategories: next },
      {
        onError: () => {
          setChosen(previous);
        },
      },
    );
  };

  return (
    <div className="mt-8">
      <AppChoiceList
        legend={t("profile.skipCategories")}
        options={SKIP_CATEGORIES.map((kind) => ({ value: kind, label: t(`music.kinds.${kind}`) }))}
        checked={chosen}
        multiple
        onChange={toggle}
      />
      {save.isError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t("profile.skipCategoriesFailed")}
        </p>
      )}
    </div>
  );
};
