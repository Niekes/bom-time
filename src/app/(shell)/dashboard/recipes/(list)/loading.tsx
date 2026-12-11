import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { RecipesSkeleton } from "@/features/recipes/components/recipe-skeletons";

// Shown the moment a link is tapped, while the server still reads the Recipes. In the (list)
// group so it never stands in for a Recipe opened from Search
const Loading = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("recipes.title")}>
      <RecipesSkeleton />
    </AppPage>
  );
};

export default Loading;
