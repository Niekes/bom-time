"use client";

import { useEventListener, useInterval, useMount } from "ahooks";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { OnDevicePanel } from "@/features/music/components/on-device-panel";
import { LOCAL_LIST } from "@/features/music/utils/offline";
import { mediaPlaying } from "@/lib/media";

const CHECK_MS = 30 * 1000;
const FREE_MS = 5 * 1000;

// The app at this address, or for the offline page itself the On Device page
const backToApp = () => {
  // A literal target (ROUTES.musicOnDevice): the security gate rejects a computed one
  if (location.pathname === ROUTES.offline) location.replace("/music/library/on-device");
  else location.reload();
};

/**
 * Coming back online (the server answers again): back to the app at once when nothing plays,
 * as an Update would (ADR 0008); else returns the way back for a button.
 */
const useBackOnline = () => {
  const [back, setBack] = useState(false);
  const check = () => {
    fetch("/api/version", { cache: "no-store" }).then(
      (response) => {
        setBack(response.ok);
      },
      () => {
        setBack(false);
      },
    );
  };
  const goIfFree = () => {
    if (back && !mediaPlaying()) backToApp();
  };
  useMount(check);
  useEventListener("online", check);
  useInterval(check, back ? undefined : CHECK_MS);
  useInterval(goIfFree, back ? FREE_MS : undefined, { immediate: true });
  return back ? backToApp : null;
};

/**
 * The page Offline (ADR 0012): this phone's Local Copies to play through and delete, without
 * sign-in, in the language it was cached in (OfflineSupport keeps that current).
 */
export const OfflinePanel = () => {
  const t = useTranslations("offline");
  const backOnline = useBackOnline();
  return (
    <AppPage title={t("title")} className="max-w-5xl">
      <p className="mb-4">{t("intro")}</p>
      {backOnline && (
        <AppButton className="mb-4" onClick={backOnline}>
          {t("backOnline")}
        </AppButton>
      )}
      <OnDevicePanel list={LOCAL_LIST} />
    </AppPage>
  );
};
