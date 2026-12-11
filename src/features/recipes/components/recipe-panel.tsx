import { useTranslations } from "next-intl";

import { AppSection } from "@/components/app-section";
import { RecipePicture } from "@/features/recipes/components/recipe-picture";

/** One Recipe: its picture, its Ingredients line by line and its Preparation. */
export const RecipePanel = ({
  slug,
  recipe,
}: {
  slug: string;
  recipe: {
    ingredients: string[];
    preparation: string;
    pictureAssetId: string | null;
    fallback: boolean;
  };
}) => {
  const t = useTranslations();
  return (
    <>
      <RecipePicture
        slug={slug}
        pictureAssetId={recipe.pictureAssetId}
        size="preview"
        className="aspect-4/3 w-full rounded-xl"
      />
      {recipe.fallback && <p className="mt-4 text-muted-foreground">{t("recipes.fallback")}</p>}
      <AppSection title={t("recipes.ingredients")}>
        <ul className="list-disc space-y-1 ps-5">
          {recipe.ingredients.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </AppSection>
      <AppSection title={t("recipes.preparation")}>
        <p className="whitespace-pre-line">{recipe.preparation}</p>
      </AppSection>
    </>
  );
};
