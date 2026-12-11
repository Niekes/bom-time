import { jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";

import { timestamps } from "./columns";

/** One language's version of a Recipe (glossary): Ingredients are lines as the cook says them. */
export type RecipeVersion = { title: string; ingredients: string[]; preparation: string };

/**
 * The household's Recipes (glossary), shared by both users, each with a German and a Portuguese
 * version (docs/adr/0032). Seeded from scripts/seed-recipes.ts until recipes are edited in the app.
 */
export const recipes = pgTable("recipe", {
  slug: text("slug").primaryKey(),
  de: jsonb("de").$type<RecipeVersion>(),
  pt: jsonb("pt").$type<RecipeVersion>(),
  // The Recipe Picture's Immich asset (docs/adr/0033)
  pictureAssetId: uuid("picture_asset_id"),
  ...timestamps,
});
