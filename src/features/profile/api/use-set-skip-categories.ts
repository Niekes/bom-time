"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import type { SkipCategory } from "@/const/skip-categories";
import { fetchJson } from "@/lib/fetch-json";

/**
 * Saves which Skip Segment kinds the user wants skipped; the refresh drops the Profile the browser
 * kept for going back, which still lists the old kinds.
 */
export const useSetSkipCategories = () => {
  const router = useRouter();
  return useMutation({
    mutationFn: (skipCategories: SkipCategory[]) =>
      fetchJson("/api/profile/skip-categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipCategories }),
      }),
    onSuccess: () => {
      router.refresh();
    },
  });
};
