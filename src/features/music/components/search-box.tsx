"use client";

import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AppChipLink } from "@/components/app-chip-link";
import { AppLinkList } from "@/components/app-link-list";
import { AppSearchbar } from "@/components/app-searchbar";
import { ROUTES } from "@/const/routes";
import {
  MAX_QUERY_LENGTH,
  MIN_SUGGESTED_LENGTH,
  type SearchFilter,
  searchFilterOf,
} from "@/features/music/api/search-input";
import { useSuggestions } from "@/features/music/api/use-search";

const FILTERS = [
  { type: undefined, label: "music.allResults" },
  { type: "video", label: "music.songsOnly" },
  { type: "long", label: "music.longOnly" },
  { type: "channel", label: "music.channelsOnly" },
  { type: "playlist", label: "music.playlistsOnly" },
] as const;

type Type = SearchFilter | undefined;

// As many as fit between the pinned bar and the tab bar on a small iPhone, so none needs scrolling
const SUGGESTIONS_SHOWN = 8;

const searchHref = (query: string, type: Type) =>
  `${ROUTES.musicSearch}?${new URLSearchParams({
    ...(query && { search: query }),
    ...(type && { type }),
  })}`;

/**
 * The field and its Search Suggestions, while it has the focus and what is typed is a new search
 * (a YouTube link gets none from the server). They cover the results below the pinned bar.
 * Picking one, like submitting, opens the search page, which remounts this.
 */
const SearchField = ({ query, type }: { query: string; type: Type }) => {
  const t = useTranslations();
  const [typed, setTyped] = useState(query);
  const [focused, setFocused] = useState(false);
  const text = typed.trim();
  const suggesting = focused && text.length >= MIN_SUGGESTED_LENGTH && text !== query;
  const suggestions = useSuggestions(text, suggesting);
  return (
    // Clear of the Library's chips above it
    <div
      className="mt-3"
      onFocus={() => {
        setFocused(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <Form
        action={ROUTES.musicSearch}
        onSubmit={() => {
          setFocused(false);
        }}
      >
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
        // Below the pinned bar (the sticky glass it sits in), over the results
        <div className="absolute inset-x-0 top-full h-dvh bg-background px-4 lg:px-8">
          <AppLinkList
            label={t("music.suggestions")}
            // The search shown is no new search: its link would leave the page as it is
            links={suggestions
              .filter((title) => title !== query)
              .slice(0, SUGGESTIONS_SHOWN)
              .map((title) => ({ href: searchHref(title, type), title }))}
          />
        </div>
      )}
    </div>
  );
};

/**
 * The YouTube Search's box, pinned below the Library's chips, with All, Songs, Long, Channels or Playlist
 * Search as filter chips kept in the URL; a pasted YouTube link opens that video (see the search page).
 */
export const SearchBox = () => {
  const t = useTranslations();
  const params = useSearchParams();
  // Trimmed like the search page does
  const query = (params.get("search") ?? "").trim();
  const current = searchFilterOf(params.get("type"));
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
