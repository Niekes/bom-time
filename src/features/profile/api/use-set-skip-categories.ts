"use client";

import { useMutation } from "@tanstack/react-query";

import type { SkipCategory } from "@/const/skip-categories";
import { fetchJson } from "@/lib/fetch-json";

/** Saves which Skip Segment kinds the user wants skipped. */
export const useSetSkipCategories = () =>
  useMutation({
    mutationFn: (skipCategories: SkipCategory[]) =>
      fetchJson("/api/profile/skip-categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipCategories }),
      }),
  });
