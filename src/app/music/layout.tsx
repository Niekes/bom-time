import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Suspense } from "react";

import DashboardLayout, { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import { AppNavLink } from "@/components/app-nav-link";
import { ROUTES } from "@/const/routes";
import { SearchBox } from "@/features/music/components/search-box";

// Music shares the signed-in shell with the dashboard, plus a search box and its tabs on every page
export const metadata = dashboardMetadata;

const TABS = [
  { href: ROUTES.music, label: "nav.feed" },
  { href: ROUTES.musicSubscriptions, label: "nav.subscriptions" },
  { href: ROUTES.musicPlaylists, label: "nav.playlists" },
  { href: ROUTES.musicWatchLater, label: "nav.watchLater" },
  { href: ROUTES.musicHistory, label: "nav.history" },
] as const;

const MusicLayout = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <DashboardLayout>
      {/* useSearchParams needs a Suspense boundary */}
      <Suspense>
        <SearchBox />
      </Suspense>
      {/* Swipes sideways when the tabs don't fit */}
      <nav
        aria-label={t("nav.musicSections")}
        className="flex gap-4 overflow-x-auto border-b px-4 whitespace-nowrap"
      >
        {TABS.map(({ href, label }) => (
          <AppNavLink
            key={href}
            href={href}
            // The Feed is Music's own page: it would otherwise be current on every Music page
            exact={href === ROUTES.music}
            className="flex min-h-11 items-center border-b-2 border-transparent text-sm font-medium aria-[current=page]:border-primary"
          >
            {t(label)}
          </AppNavLink>
        ))}
      </nav>
      {children}
    </DashboardLayout>
  );
};

export default MusicLayout;
