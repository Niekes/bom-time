"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import type { LocaleInput } from "@/features/profile/api/locale-input";
import { fetchJson } from "@/lib/fetch-json";

/** Saves the user's locale; the refresh re-renders the server components in the new language. */
export const useSetLocale = () => {
  const router = useRouter();
  return useMutation({
    mutationFn: (input: LocaleInput) =>
      fetchJson<LocaleInput>("/api/profile/locale", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      router.refresh();
    },
  });
};
