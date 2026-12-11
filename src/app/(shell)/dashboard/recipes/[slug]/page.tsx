import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { recipeSlugParam } from "@/features/recipes/api/recipe-input";
import { RecipePanel } from "@/features/recipes/components/recipe-panel";
import { getRecipe } from "@/features/recipes/server/recipes";

const RecipePage = async ({ params }: { params: Promise<{ slug: string }> }) => {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const recipe = recipeSlugParam.safeParse(slug).success ? await getRecipe(slug, locale) : null;
  if (!recipe) notFound();
  return (
    <AppPage title={recipe.title} back={ROUTES.recipes}>
      <RecipePanel slug={slug} recipe={recipe} />
    </AppPage>
  );
};

export default RecipePage;
