"use client";

import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppChipLink } from "@/components/app-chip-link";
import { AppLinkList } from "@/components/app-link-list";
import { AppSearchbar } from "@/components/app-searchbar";
import { ROUTES } from "@/const/routes";
import { MAX_QUERY_LENGTH } from "@/features/music/api/search-input";
import { useSuggestions } from "@/features/music/api/use-search";

const FILTERS = [
  { type: undefined, label: "music.allResults" },
  { type: "playlist", label: "music.playlistsOnly" },
] as const;

type Type = "playlist" | undefined;

const searchHref = (query: string, type: Type) =>
  `${ROUTES.musicSearch}?${new URLSearchParams({
    ...(query && { search: query }),
    ...(type && { type }),
  })}`;

/**
 * The field and its Search Suggestions, while what is typed is a new search of two letters or
 * more (a YouTube link gets none from the server). Picking one, like submitting, opens the search page, which remounts this.
 */
const SearchField = ({ query, type }: { query: string; type: Type }) => {
  const t = useTranslations();
  const [typed, setTyped] = useState(query);
  const text = typed.trim();
  const suggesting = text.length >= 2 && text !== query;
  const suggestions = useSuggestions(text, suggesting);
  return (
    <>
      <Form action={ROUTES.musicSearch}>
        <AppSearchbar
          label={t("music.search")}
          placeholder={t("music.searchPlaceholder")}
          defaultValue={query}
          maxLength={MAX_QUERY_LENGTH}
          onChange={setTyped}
        />
        {type && <input type="hidden" name="type" value={type} />}
      </Form>
      {suggesting && suggestions.length > 0 && (
        <AppLinkList
          label={t("music.suggestions")}
          links={suggestions.map((title) => ({ href: searchHref(title, type), title }))}
        />
      )}
    </>
  );
};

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
      <SearchField key={`${current ?? "all"}:${query}`} query={query} type={current} />
      <nav aria-label={t("music.searchFilter")} className="mt-2 flex gap-2">
        {FILTERS.map(({ type, label }) => (
          <AppChipLink key={label} href={searchHref(query, type)} active={type === current}>
            {t(label)}
          </AppChipLink>
        ))}
      </nav>
    </search>
  );
};
