"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useLocalStorageState } from "ahooks";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppList, AppListButton } from "@/components/app-list";
import { AppSection } from "@/components/app-section";
import { ROUTES } from "@/const/routes";
import { usePlaying } from "@/features/music/hooks/use-playing";
import { READING_KEY } from "@/features/weather/utils/reading";
import { authClient } from "@/lib/auth-client";

export const SignOutButton = () => {
  const t = useTranslations();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { stop } = usePlaying();
  const [, setReading] = useLocalStorageState(READING_KEY);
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
    // Nor hear what this one was playing, nor see where they were (docs/adr/0021)
    stop();
    setReading(undefined);
    router.push(ROUTES.signIn);
    // And no page the browser kept for going back (next.config.ts staleTimes)
    router.refresh();
  };
  return (
    <AppSection title={t("profile.account")}>
      <AppList>
        <AppListButton
          destructive
          onClick={() => {
            void signOut();
          }}
        >
          {t("nav.signOut")}
        </AppListButton>
      </AppList>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t("nav.signOutFailed")}
        </p>
      )}
    </AppSection>
  );
};
