"use client";

import Form from "next/form";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { AppSearchbar } from "@/components/app-searchbar";
import { ROUTES } from "@/const/routes";
import { MAX_QUERY_LENGTH } from "@/features/music/api/search-input";

/**
 * The search box of the Search tab, pinned below its title; a pasted YouTube link opens that video
 * (see the search page).
 */
export const SearchBox = () => {
  const t = useTranslations();
  const query = useSearchParams().get("search") ?? "";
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
      </Form>
    </search>
  );
};
