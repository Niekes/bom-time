"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { ROUTES } from "@/const/routes";
import { usePlaying } from "@/features/music/components/playing";
import { authClient } from "@/lib/auth-client";

export const SignOutButton = () => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { stop } = usePlaying();
  const [failed, setFailed] = useState(false);
  const signOut = async () => {
    setFailed(false);
    // better-fetch throws (not returns) on network errors; either way the session may still be live
    const result = await authClient.signOut().catch(() => ({ error: {} }));
    if (result.error) {
      setFailed(true);
      return;
    }
    // cache keys are not per user, so the next user on this browser must not see this one's data
    queryClient.clear();
    // Nor hear what this one was playing
    stop();
    router.push(ROUTES.signIn);
  };
  return (
    <div className="flex items-center gap-3">
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("nav.signOutFailed")}
        </p>
      )}
      <AppButton
        variant="outline"
        size="sm"
        onClick={() => {
          void signOut();
        }}
      >
        {t("nav.signOut")}
      </AppButton>
    </div>
  );
};
