import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AppNavLink } from "@/components/app-nav-link";
import { ROUTES } from "@/const/routes";
import { LocalCopyResumer } from "@/features/music/components/local-copy-resumer";
import { OfflineSupport } from "@/features/music/components/offline-support";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Icons from Lucide (ISC); shortcut: inlined for three icons, switch to lucide-react once shadcn components need it
const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-6 md:hidden"
  >
    {children}
  </svg>
);

const DESTINATIONS = [
  {
    href: ROUTES.dashboard,
    label: "nav.home",
    exact: true,
    icon: (
      <>
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </>
    ),
  },
  {
    href: ROUTES.music,
    label: "nav.music",
    exact: false,
    icon: (
      <>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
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

/** Start, Music and Profile: a bar of icons at the bottom on phones, text links at the top on larger screens. */
const DashboardLayout = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <>
      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t bg-background pb-[env(safe-area-inset-bottom,0px)] md:static md:justify-start md:gap-4 md:border-t-0 md:border-b md:px-4 md:py-3 md:pb-3"
      >
        {DESTINATIONS.map(({ href, label, exact, icon }) => (
          <AppNavLink
            key={href}
            href={href}
            exact={exact}
            // Not by colour alone: a bar marks the current destination on phones, weight on larger screens
            className="flex min-h-11 min-w-11 flex-1 items-center justify-center border-t-2 border-transparent font-medium aria-[current=page]:border-primary md:flex-none md:border-0 md:aria-[current=page]:font-semibold"
          >
            <Icon>{icon}</Icon>
            <span className="max-md:sr-only">{t(label)}</span>
          </AppNavLink>
        ))}
      </nav>
      {/* The home-screen app opens here, so unfinished Local Copies resume on every signed-in page */}
      <LocalCopyResumer />
      {/* The build ID is read on the server, as in the root layout (docs/adr/0008) */}
      <OfflineSupport build={process.env.NEXT_DEPLOYMENT_ID} />
      {/* On phones the bar covers the bottom: keep content and focused elements clear of it */}
      <main className="flex flex-1 flex-col max-md:pb-[calc(3rem+env(safe-area-inset-bottom,0px))]">
        {children}
      </main>
    </>
  );
};

export default DashboardLayout;
