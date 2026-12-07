import { useTranslations } from "next-intl";

import { AppChipLink } from "@/components/app-chip-link";
import { ROUTES } from "@/const/routes";

const SECTIONS = [
  { href: ROUTES.musicLibrary, label: "nav.playlists" },
  { href: ROUTES.musicSavedVideos, label: "nav.savedVideos" },
  { href: ROUTES.musicSubscriptions, label: "nav.subscriptions" },
  { href: ROUTES.musicHistory, label: "nav.history" },
  { href: ROUTES.musicOnDevice, label: "nav.onDevice" },
] as const;

/** A chip per section of the Library (glossary), the Saved Playlists first; none has a ‹. */
export const LibraryChips = () => {
  const t = useTranslations();
  return (
    // Swipes sideways when the chips don't fit
    <nav aria-label={t("nav.librarySections")} className="flex gap-2 overflow-x-auto">
      {SECTIONS.map(({ href, label }) => (
        <AppChipLink key={href} href={href}>
          {t(label)}
        </AppChipLink>
      ))}
    </nav>
  );
};
