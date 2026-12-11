import { z } from "zod";

import { SKIP_CATEGORIES } from "@/const/skip-categories";

/** The Skip Segment kinds the user wants skipped; stored deduplicated in a fixed order. */
export const skipCategoriesInput = z.object({
  skipCategories: z
    .array(z.enum(SKIP_CATEGORIES))
    .transform((chosen) => SKIP_CATEGORIES.filter((kind) => chosen.includes(kind))),
});

export type SkipCategoriesInput = z.input<typeof skipCategoriesInput>;
