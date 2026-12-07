import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import DashboardLayout, { metadata as dashboardMetadata } from "@/app/dashboard/layout";
import { AppNavLink } from "@/components/app-nav-link";
import { ROUTES } from "@/const/routes";
import { PreloadPlayer } from "@/features/music/components/preload-player";

// Music shares the signed-in shell with the dashboard, plus its tabs
export const metadata = dashboardMetadata;

const TABS = [
  { href: ROUTES.music, label: "nav.feed" },
  { href: ROUTES.musicSearch, label: "nav.search" },
  { href: ROUTES.musicLibrary, label: "nav.library" },
] as const;

const MusicLayout = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <DashboardLayout>
      {/* Stays right under the status bar, opaque, so scrolled content never shows through */}
      <nav
        aria-label={t("nav.musicSections")}
        className="sticky top-[env(safe-area-inset-top,0px)] z-10 flex gap-6 border-b bg-background px-4"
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
      <PreloadPlayer />
    </DashboardLayout>
  );
};

export default MusicLayout;
