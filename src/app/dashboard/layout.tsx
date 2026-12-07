import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AppGlass } from "@/components/app-glass";
import { AppNavLink } from "@/components/app-nav-link";
import { ROUTES } from "@/const/routes";
import { LocalCopyResumer } from "@/features/music/components/local-copy-resumer";
import { OfflineSupport } from "@/features/music/components/offline-support";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Icons from Lucide (ISC); shortcut: inlined for four icons, switch to lucide-react once shadcn components need it
const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    // Filled on the current tab, so it is marked by more than colour
    className="size-6 group-aria-[current=page]:fill-current/25"
  >
    {children}
  </svg>
);

// The Feed is Music's own page: exact, or it would be current on every Music page
const TABS = [
  {
    href: ROUTES.music,
    label: "nav.feed",
    exact: true,
    icon: (
      <>
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </>
    ),
  },
  {
    href: ROUTES.musicSearch,
    label: "nav.search",
    exact: false,
    icon: (
      <>
        <path d="m21 21-4.34-4.34" />
        <circle cx="11" cy="11" r="8" />
      </>
    ),
  },
  {
    href: ROUTES.musicLibrary,
    label: "nav.library",
    exact: false,
    icon: (
      <>
        <rect width="8" height="18" x="3" y="3" rx="1" />
        <path d="M7 3v18" />
        <path d="M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z" />
      </>
    ),
  },
  {
    href: ROUTES.profile,
    label: "nav.profile",
    exact: false,
    icon: (
      <>
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </>
    ),
  },
] as const;

/** The signed-in shell: a glass tab bar at the bottom, on every screen size (docs/adr/0013). */
const DashboardLayout = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <>
      <AppGlass className="fixed inset-x-0 bottom-0 z-20 border-t border-border/50 pb-[env(safe-area-inset-bottom,0px)]">
        <nav aria-label={t("nav.main")} className="mx-auto flex h-14 max-w-lg">
          {TABS.map(({ href, label, exact, icon }) => (
            <AppNavLink
              key={href}
              href={href}
              exact={exact}
              className="group flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground"
            >
              <Icon>{icon}</Icon>
              {t(label)}
            </AppNavLink>
          ))}
        </nav>
      </AppGlass>
      {/* The home-screen app opens here, so unfinished Local Copies resume on every signed-in page */}
      <LocalCopyResumer />
      {/* The build ID is read on the server, as in the root layout (docs/adr/0008) */}
      <OfflineSupport build={process.env.NEXT_DEPLOYMENT_ID} />
      {/* The tab bar covers the bottom: keep content clear of it */}
      <main className="flex flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))]">
        {children}
      </main>
    </>
  );
};

export default DashboardLayout;
