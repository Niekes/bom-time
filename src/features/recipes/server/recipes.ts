import { eq } from "drizzle-orm";
import type { Locale } from "next-intl";

import { recipeIn } from "@/features/recipes/utils/recipe-in";
import { db } from "@/lib/db/drizzle";
import { recipes } from "@/lib/db/schema";

/** Every Recipe's title in the reader's Language, alphabetically; Recipes belong to both users. */
export const listRecipes = async (locale: Locale) => {
  const rows = await db.select().from(recipes);
  return rows
    .flatMap((row) => {
      const recipe = recipeIn(row, locale);
      return recipe
        ? [{ slug: row.slug, title: recipe.title, pictureAssetId: row.pictureAssetId }]
        : [];
    })
    .sort((a, b) => a.title.localeCompare(b.title, locale));
};

/** One Recipe in the reader's Language, or null for an unknown slug. */
export const getRecipe = async (slug: string, locale: Locale) => {
  const [row] = await db.select().from(recipes).where(eq(recipes.slug, slug));
  const recipe = row && recipeIn(row, locale);
  return recipe ? { ...recipe, pictureAssetId: row.pictureAssetId } : null;
};

/** The Immich asset of a Recipe's picture, or null without one or for an unknown slug. */
export const pictureAssetOf = async (slug: string) => {
  const [row] = await db
    .select({ assetId: recipes.pictureAssetId })
    .from(recipes)
    .where(eq(recipes.slug, slug));
  return row?.assetId ?? null;
};
