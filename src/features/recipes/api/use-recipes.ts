"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";

import { ROUTES } from "@/const/routes";
import { fetchJson } from "@/lib/fetch-json";
import { queryKeys } from "@/lib/query-keys";

/** Every Recipe's title in the reader's Language, alphabetically. */
export const useRecipes = () =>
  useQuery({
    // Keyed by the Language, so a change of it loads the titles anew
    queryKey: queryKeys.recipes.list(useLocale()).queryKey,
    queryFn: () => fetchJson<{ slug: string; title: string }[]>(ROUTES.recipesApi),
  });
