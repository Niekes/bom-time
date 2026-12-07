"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import type { LocaleInput } from "@/features/profile/api/locale-input";
import type { ThemeInput } from "@/features/profile/api/theme-input";
import { fetchJson } from "@/lib/fetch-json";

type Inputs = { locale: LocaleInput; theme: ThemeInput };

/**
 * Saves the user's Language or Theme; the refresh re-renders the server components from the new
 * cookie, in the new language or under the new <meta name="color-scheme">.
 */
export const useSetPreference = <K extends keyof Inputs>(name: K) => {
  const router = useRouter();
  return useMutation({
    mutationFn: (input: Inputs[K]) =>
      fetchJson<Inputs[K]>(`/api/profile/${name}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      router.refresh();
    },
  });
};
