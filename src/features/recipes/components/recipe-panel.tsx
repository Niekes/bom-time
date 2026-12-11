import { useTranslations } from "next-intl";

import { AppCard } from "@/components/app-card";
import { AppSection } from "@/components/app-section";
import { RecipePicture } from "@/features/recipes/components/recipe-picture";

/** One Recipe: its picture, its Ingredients line by line and its Preparation. */
export const RecipePanel = ({
  slug,
  recipe,
}: {
  slug: string;
  recipe: { ingredients: string[]; preparation: string; picture: boolean; fallback: boolean };
}) => {
  const t = useTranslations();
  return (
    <>
      <RecipePicture
        slug={slug}
        picture={recipe.picture}
        size="preview"
        className="aspect-4/3 w-full rounded-xl"
      />
      {recipe.fallback && <p className="mt-4 text-muted-foreground">{t("recipes.fallback")}</p>}
      <AppSection title={t("recipes.ingredients")}>
        <AppCard>
          <ul className="list-disc space-y-1 ps-5">
            {recipe.ingredients.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </AppCard>
      </AppSection>
      <AppSection title={t("recipes.preparation")}>
        <AppCard>
          <p className="whitespace-pre-line">{recipe.preparation}</p>
        </AppCard>
      </AppSection>
    </>
  );
};
