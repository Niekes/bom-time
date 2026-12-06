"use client";

import { useEventListener, useLocalStorageState, useMount, useNetwork } from "ahooks";
import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";

import { ROUTES } from "@/const/routes";
import { sendKeptProgress } from "@/features/music/api/kept-progress";
import { CACHED_IN_KEY } from "@/features/music/utils/offline";

// The worker caches the offline page as rendered then: a new Language renders it anew
const useOfflinePageInLanguage = (enabled: boolean, build: string | undefined) => {
  const locale = useLocale();
  const [cachedIn, setCachedIn] = useLocalStorageState<string>(CACHED_IN_KEY);
  useEffect(() => {
    if (!enabled || cachedIn === locale) return;
    caches
      .open(`offline-${String(build)}`)
      .then((cache) => cache.add(ROUTES.offline))
      .then(
        () => {
          setCachedIn(locale);
        },
        () => undefined,
      );
  }, [enabled, build, locale, cachedIn, setCachedIn]);
};

/**
 * What Offline needs on every signed-in page (ADR 0012): the service worker for this build,
 * the offline page cached in the user's Language, Progress kept Offline sent once the network is
 * back, and a bar while it is gone. The bar never leaves the page: a Local Copy plays on. Its
 * link is a full page load, which the service worker answers with the offline page.
 */
export const OfflineSupport = ({ build }: { build: string | undefined }) => {
  const t = useTranslations("offline");
  const { online = true } = useNetwork();
  const enabled = process.env.NODE_ENV === "production" && Boolean(build);
  useOfflinePageInLanguage(enabled, build);
  // Without the app's storage (an older browser) nothing was kept
  const send = () => {
    sendKeptProgress().catch(() => undefined);
  };
  useMount(() => {
    if (enabled && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(`/sw?${new URLSearchParams({ build: String(build) })}`)
        .catch((error: unknown) => {
          console.error("Service worker not registered", error);
        });
    }
    send();
  });
  useEventListener("online", send);
  if (online) return null;
  return (
    <output className="flex flex-wrap gap-x-2 bg-muted px-4 py-2 text-sm">
      {t("bar")}
      <a href={ROUTES.offline} className="font-medium underline">
        {t("toLocalCopies")}
      </a>
    </output>
  );
};
