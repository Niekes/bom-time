import { useTranslations } from "next-intl";

import { AppLinkList } from "@/components/app-link-list";
import { ROUTES } from "@/const/routes";
import { RecipePicture } from "@/features/recipes/components/recipe-picture";

/** The household's Recipes, each with its picture, opening the recipe. */
export const RecipesPanel = ({
  recipes,
}: {
  recipes: { slug: string; title: string; picture: boolean }[];
}) => {
  const t = useTranslations();
  if (recipes.length === 0) return <p className="text-muted-foreground">{t("recipes.empty")}</p>;
  return (
    <AppLinkList
      label={t("recipes.title")}
      links={recipes.map(({ slug, title, picture }) => ({
        href: `${ROUTES.recipes}/${slug}`,
        title,
        media: (
          <RecipePicture
            slug={slug}
            picture={picture}
            size="thumbnail"
            className="size-14 rounded-lg"
          />
        ),
      }))}
    />
  );
};
