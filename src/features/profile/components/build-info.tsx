"use client";

import { useQuery } from "@tanstack/react-query";
import { useMount } from "ahooks";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { AppList, AppListItem } from "@/components/app-list";
import { AppSection } from "@/components/app-section";
import { queryKeys } from "@/lib/query-keys";

/**
 * The Build of this page, of the server and of the service worker controlling it (docs/adr/0008),
 * so a deploy can be followed to this phone. A Build ID is `<commit>-<build time in seconds>`.
 */
export const BuildInfo = ({ page }: { page: string | undefined }) => {
  const t = useTranslations("profile");
  const format = useFormatter();
  const { data: server } = useQuery({
    ...queryKeys.profile.version,
    // Plain fetch, as Offline does: the route is public and a failed answer just shows no Build
    queryFn: async () =>
      (await fetch("/api/version", { cache: "no-store" })).json() as Promise<{ id?: string }>,
    select: ({ id }) => id,
  });
  // The worker is registered as /sw?build=<Build ID>. Builds show only after mount (undefined
  // until then): the server has no worker, and build times read in the phone's time zone, not UTC
  const [worker, setWorker] = useState<string | null>();
  useMount(() => {
    const url = "serviceWorker" in navigator ? navigator.serviceWorker.controller?.scriptURL : null;
    setWorker(url ? new URL(url).searchParams.get("build") : null);
  });

  const show = (build: string | null | undefined) => {
    if (worker === undefined || !build) return t("noBuild");
    if (!/^.+-\d+$/.test(build)) return build;
    const cut = build.lastIndexOf("-");
    const built = new Date(Number(build.slice(cut + 1)) * 1000);
    // The phone's zone: next-intl hands the client the server's (UTC in Docker)
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return `${build.slice(0, cut)} · ${format.dateTime(built, { dateStyle: "short", timeStyle: "short", timeZone })}`;
  };

  return (
    <AppSection title={t("builds")}>
      <AppList>
        <AppListItem title={t("buildPage")} after={show(page)} />
        <AppListItem title={t("buildServer")} after={show(server)} />
        <AppListItem title={t("buildWorker")} after={show(worker)} />
      </AppList>
    </AppSection>
  );
};
