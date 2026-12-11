import { getLocale, getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { RecipesPanel } from "@/features/recipes/components/recipes-panel";
import { listRecipes } from "@/features/recipes/server/recipes";

const RecipesPage = async () => {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const recipes = await listRecipes(locale);
  return (
    <AppPage title={t("recipes.title")}>
      <RecipesPanel recipes={recipes} />
    </AppPage>
  );
};

export default RecipesPage;
