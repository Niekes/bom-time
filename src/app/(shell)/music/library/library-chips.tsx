import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { AppChipLink } from "@/components/app-chip-link";
import { ROUTES } from "@/const/routes";

const SECTIONS = [
  { href: ROUTES.musicLibrary, label: "nav.savedVideos" },
  { href: ROUTES.musicPlaylists, label: "nav.playlists" },
  { href: ROUTES.musicHistory, label: "nav.history" },
  { href: ROUTES.musicOnDevice, label: "nav.onDevice" },
] as const;

/**
 * A chip per section of the Library (glossary), the Favourites first; none has a ‹. The last one
 * opens the YouTube Search, which shows this row too.
 */
export const LibraryChips = () => {
  const t = useTranslations();
  return (
    // Swipes sideways when the chips don't fit
    <nav aria-label={t("nav.libraryChips")} className="flex gap-2 overflow-x-auto">
      {SECTIONS.map(({ href, label }) => (
        <AppChipLink key={href} href={href}>
          {t(label)}
        </AppChipLink>
      ))}
      <AppChipLink href={ROUTES.musicSearch}>
        <Search aria-hidden="true" className="me-1.5 size-4" />
        {t("nav.youtube")}
      </AppChipLink>
    </nav>
  );
};
