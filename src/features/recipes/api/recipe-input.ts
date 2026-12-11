import { z } from "zod";

// A Recipe's fixed key (docs/adr/0032), as in scripts/seed-recipes.ts
export const recipeSlugParam = z.string().regex(/^[a-z0-9-]{1,64}$/);

// Immich's sizes: thumbnail for lists, preview for the recipe; never the original (docs/adr/0033)
export const pictureSize = z.enum(["thumbnail", "preview"]).catch("thumbnail");
export type PictureSize = z.infer<typeof pictureSize>;
