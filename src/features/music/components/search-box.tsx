"use client";

import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { AppChipLink } from "@/components/app-chip-link";
import { AppSearchbar } from "@/components/app-searchbar";
import { ROUTES } from "@/const/routes";
import { MAX_QUERY_LENGTH } from "@/features/music/api/search-input";

const FILTERS = [
  { type: undefined, label: "music.allResults" },
  { type: "playlist", label: "music.playlistsOnly" },
] as const;

/**
 * The search box of the Search tab, pinned below its title, with All or Playlist Search as filter
 * chips kept in the URL; a pasted YouTube link opens that video (see the search page).
 */
export const SearchBox = () => {
  const t = useTranslations();
  const params = useSearchParams();
  const query = params.get("search") ?? "";
  const current = params.get("type") === "playlist" ? "playlist" : undefined;
  return (
    <search>
      <Form action={ROUTES.musicSearch}>
        <AppSearchbar
          key={query}
          label={t("music.search")}
          placeholder={t("music.searchPlaceholder")}
          defaultValue={query}
          maxLength={MAX_QUERY_LENGTH}
        />
        {current && <input type="hidden" name="type" value={current} />}
      </Form>
      <nav aria-label={t("music.searchFilter")} className="mt-2 flex gap-2">
        {FILTERS.map(({ type, label }) => (
          <AppChipLink
            key={label}
            href={`${ROUTES.musicSearch}?${new URLSearchParams({
              ...(query && { search: query }),
              ...(type && { type }),
            })}`}
            active={type === current}
          >
            {t(label)}
          </AppChipLink>
        ))}
      </nav>
    </search>
  );
};
