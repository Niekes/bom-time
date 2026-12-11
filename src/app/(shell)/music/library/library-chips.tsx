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
 * leads out of the Library, to the YouTube Search, with a history step so back returns here.
 */
export const LibraryChips = () => {
  const t = useTranslations();
  return (
    // Swipes sideways when the chips don't fit. Out to the screen's edge, over the room the pinned
    // row keeps for the Search button, and passing under the button; the end padding lets the last
    // chip clear it
    <nav aria-label={t("nav.libraryChips")} className="-mr-16 flex gap-2 overflow-x-auto pr-16">
      {SECTIONS.map(({ href, label }) => (
        <AppChipLink key={href} href={href}>
          {t(label)}
        </AppChipLink>
      ))}
      <AppChipLink href={ROUTES.musicSearch} replace={false}>
        <Search aria-hidden="true" className="me-1.5 size-4" />
        {t("nav.youtube")}
      </AppChipLink>
    </nav>
  );
};
