import { ChefHat, House, Search, SixteenthNotes, User } from "lucide-react";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AppTabbar } from "@/components/app-tabbar";
import { ROUTES } from "@/const/routes";
import { LocalCopyResumer } from "@/features/music/components/local-copy-resumer";
import { OfflineSupport } from "@/features/music/components/offline-support";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Music's start page: exact, or it would be current on every Music page
const TABS = [
  {
    href: ROUTES.music,
    label: "nav.home",
    exact: true,
    icon: <House />,
  },
  {
    href: ROUTES.musicSearch,
    label: "nav.search",
    exact: false,
    icon: <Search />,
  },
  {
    href: ROUTES.musicLibrary,
    label: "nav.library",
    exact: false,
    icon: <SixteenthNotes />,
  },
  {
    href: ROUTES.recipes,
    label: "nav.recipes",
    exact: false,
    icon: <ChefHat />,
  },
  {
    href: ROUTES.profile,
    label: "nav.profile",
    exact: false,
    icon: <User />,
  },
] as const;

/** The signed-in shell: Konsta's glass tab bar at the bottom, on every screen size (docs/adr/0013). Music and Profile share this one mount, so the tab bar's pill slides between them instead of flying in from the left. */
const ShellLayout = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <>
      <AppTabbar
        label={t("nav.main")}
        tabs={TABS.map((tab) => ({ ...tab, label: t(tab.label) }))}
      />
      {/* The home-screen app opens here, so unfinished Local Copies resume on every signed-in page */}
      <LocalCopyResumer />
      {/* The build ID is read on the server, as in the root layout (docs/adr/0008) */}
      <OfflineSupport build={process.env.NEXT_DEPLOYMENT_ID} />
      {/* The tab bar covers the bottom: keep content clear of it */}
      <main className="flex flex-1 flex-col pb-(--tabbar-space)">{children}</main>
    </>
  );
};

export default ShellLayout;
