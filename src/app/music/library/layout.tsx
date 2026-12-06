import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { AppNavLink } from "@/components/app-nav-link";
import { ROUTES } from "@/const/routes";

const SECTIONS = [
  { href: ROUTES.musicLibrary, label: "nav.playlists" },
  { href: ROUTES.musicWatchLater, label: "nav.watchLater" },
  { href: ROUTES.musicSubscriptions, label: "nav.subscriptions" },
  { href: ROUTES.musicHistory, label: "nav.history" },
  { href: ROUTES.musicOnDevice, label: "nav.onDevice" },
] as const;

/** The Library (glossary): a chip per section above each, the Saved Playlists first. */
const LibraryLayout = ({ children }: { children: ReactNode }) => {
  const t = useTranslations();
  return (
    <>
      {/* Swipes sideways when the chips don't fit */}
      <nav
        aria-label={t("nav.librarySections")}
        className="mx-auto flex w-full max-w-5xl gap-2 overflow-x-auto px-4 pt-4 whitespace-nowrap"
      >
        {SECTIONS.map(({ href, label }) => (
          <AppNavLink
            key={href}
            href={href}
            exact
            className="flex min-h-11 items-center rounded-full bg-muted px-4 text-sm font-medium aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {t(label)}
          </AppNavLink>
        ))}
      </nav>
      {children}
    </>
  );
};

export default LibraryLayout;
