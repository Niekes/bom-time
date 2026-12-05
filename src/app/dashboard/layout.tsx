import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { SignOutButton } from "@/app/dashboard/sign-out-button";
import { ROUTES } from "@/const/routes";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const DashboardLayout = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <>
      <header className="flex items-center justify-between gap-4 border-b px-4 py-3">
        <nav className="flex gap-4">
          <Link href={ROUTES.dashboard} className="font-medium">
            {t("nav.home")}
          </Link>
          <Link href={ROUTES.music} className="font-medium">
            {t("nav.music")}
          </Link>
          <Link href={ROUTES.musicHistory} className="font-medium">
            {t("nav.history")}
          </Link>
          <Link href={ROUTES.musicWatchLater} className="font-medium">
            {t("nav.watchLater")}
          </Link>
          <Link href={ROUTES.musicPlaylists} className="font-medium">
            {t("nav.playlists")}
          </Link>
          <Link href={ROUTES.musicSubscriptions} className="font-medium">
            {t("nav.subscriptions")}
          </Link>
          <Link href={ROUTES.profile} className="font-medium">
            {t("nav.profile")}
          </Link>
        </nav>
        <SignOutButton />
      </header>
      {children}
    </>
  );
};

export default DashboardLayout;
