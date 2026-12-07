import { useTranslations } from "next-intl";

import { AppGlass } from "@/components/app-glass";
import { AppNavLink } from "@/components/app-nav-link";
import { ROUTES } from "@/const/routes";

const SECTIONS = [
  { href: ROUTES.musicLibrary, label: "nav.playlists" },
  { href: ROUTES.musicWatchLater, label: "nav.watchLater" },
  { href: ROUTES.musicSubscriptions, label: "nav.subscriptions" },
  { href: ROUTES.musicHistory, label: "nav.history" },
  { href: ROUTES.musicOnDevice, label: "nav.onDevice" },
] as const;

/**
 * A chip per section of the Library (glossary), the Saved Playlists first. Chips look like
 * filters: switching one adds no back step, so no section has a ‹ (docs/adr/0013).
 */
export const LibraryChips = () => {
  const t = useTranslations();
  return (
    // Swipes sideways when the chips don't fit
    <nav
      aria-label={t("nav.librarySections")}
      className="flex gap-2 overflow-x-auto whitespace-nowrap"
    >
      {SECTIONS.map(({ href, label }) => (
        <AppGlass key={href} className="shrink-0 rounded-full border border-border/50">
          <AppNavLink
            href={href}
            exact
            replace
            className="flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-foreground aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {t(label)}
          </AppNavLink>
        </AppGlass>
      ))}
    </nav>
  );
};
