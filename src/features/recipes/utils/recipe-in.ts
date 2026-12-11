import type { Locale } from "next-intl";

import type { RecipeVersion } from "@/lib/db/schema/recipes";

type Versions = { de: RecipeVersion | null; pt: RecipeVersion | null };

/** A Recipe in the reader's Language, else in the other one, flagged as a fallback (docs/adr/0026). */
export const recipeIn = ({ de, pt }: Versions, locale: Locale) => {
  const [own, other] = locale === "de" ? [de, pt] : [pt, de];
  if (own) return { ...own, fallback: false };
  return other ? { ...other, fallback: true } : null;
};
