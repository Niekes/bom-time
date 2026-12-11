import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AppSkeleton } from "@/components/app-skeleton";

const ROWS = [0, 1, 2, 3, 4, 5];

// Says "loading" to screen readers; the placeholders inside are hidden from them
const Loading = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <output className="block">
      <span className="sr-only">{t("recipes.loading")}</span>
      {children}
    </output>
  );
};

/** Placeholders shaped like the Recipes list: a thumbnail and a title per row. */
export const RecipesSkeleton = () => (
  <Loading>
    <div className="grid gap-3">
      {ROWS.map((row) => (
        <div key={row} className="flex items-center gap-3">
          <AppSkeleton className="size-14 shrink-0 rounded-lg" />
          <AppSkeleton className="h-4 w-3/5" />
        </div>
      ))}
    </div>
  </Loading>
);

/** Placeholders shaped like one Recipe: its picture, then lines of text. */
export const RecipeSkeleton = () => (
  <Loading>
    <AppSkeleton className="aspect-4/3 w-full rounded-xl" />
    <div className="mt-6 grid gap-2">
      {ROWS.map((row) => (
        <AppSkeleton key={row} className="h-4 w-4/5" />
      ))}
    </div>
  </Loading>
);
