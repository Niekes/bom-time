"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { SKIP_CATEGORIES, type SkipCategory } from "@/const/skip-categories";
import { useSetSkipCategories } from "@/features/profile/api/use-set-skip-categories";

/** The Skip Segment kinds Music skips for the user, one checkbox each, saved on change. */
export const SkipCategoriesList = ({ initial }: { initial: readonly string[] }) => {
  const t = useTranslations();
  const [chosen, setChosen] = useState(initial);
  const save = useSetSkipCategories();

  const toggle = (kind: SkipCategory, on: boolean) => {
    const previous = chosen;
    const next = SKIP_CATEGORIES.filter((k) => (k === kind ? on : chosen.includes(k)));
    setChosen(next);
    save.mutate(next, {
      onError: () => {
        setChosen(previous);
      },
    });
  };

  return (
    <fieldset className="mt-8 grid gap-2">
      <legend className="mb-3 text-sm font-medium">{t("profile.skipCategories")}</legend>
      {SKIP_CATEGORIES.map((kind) => (
        <label key={kind} className="flex w-fit items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={chosen.includes(kind)}
            disabled={save.isPending}
            onChange={(event) => {
              toggle(kind, event.target.checked);
            }}
            className="accent-primary focus-visible:outline-2 focus-visible:outline-offset-2"
          />
          {t(`music.kinds.${kind}`)}
        </label>
      ))}
      {save.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t("profile.skipCategoriesFailed")}
        </p>
      )}
    </fieldset>
  );
};
