"use client";

import { useMutation } from "@tanstack/react-query";

import { authClient } from "@/lib/auth-client";
import { fetchJson } from "@/lib/fetch-json";

/** Registers another passkey for the signed-in user; the passkey client refetches the list. */
export const useAddPasskey = () =>
  useMutation({
    mutationFn: async () => {
      // Returns (never throws) a failed or cancelled ceremony; throw it so the mutation errors
      const { error } = await authClient.passkey.addPasskey();
      if (error) throw new Error(error.message);
    },
  });

/** Deletes one of the user's passkeys; the server keeps the last one. */
export const useDeletePasskey = () =>
  useMutation({
    mutationFn: (id: string) =>
      fetchJson(`/api/profile/passkeys/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      authClient.$store.notify("$listPasskeys");
    },
  });
