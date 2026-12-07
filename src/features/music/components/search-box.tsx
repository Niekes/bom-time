"use client";

import Form from "next/form";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { AppInput } from "@/components/app-input";
import { ROUTES } from "@/const/routes";
import { MAX_QUERY_LENGTH } from "@/features/music/api/search-input";

const FILTERS = [
  { type: undefined, label: "music.allResults" },
  { type: "playlist", label: "music.playlistsOnly" },
] as const;

/**
 * The search box of the Search tab, with All or Playlist Search kept in the URL; a pasted
 * YouTube link opens that video (see the search page).
 */
export const SearchBox = () => {
  const t = useTranslations();
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const current = params.get("type") === "playlist" ? "playlist" : undefined;
  return (
    <search className="mx-auto block w-full max-w-5xl px-4 pt-4">
      <Form action={ROUTES.musicSearch} className="flex items-end gap-2">
        <div className="flex-1">
          <AppInput
            key={query}
            type="search"
            name="q"
            required
            maxLength={MAX_QUERY_LENGTH}
            defaultValue={query}
            label={t("music.search")}
            placeholder={t("music.searchPlaceholder")}
          />
        </div>
        {current && <input type="hidden" name="type" value={current} />}
        <AppButton type="submit">{t("music.search")}</AppButton>
      </Form>
      <nav aria-label={t("music.searchFilter")} className="mt-2 flex gap-2">
        {FILTERS.map(({ type, label }) => (
          <AppButton
            key={label}
            variant={type === current ? "secondary" : "ghost"}
            size="sm"
            asChild
          >
            <Link
              href={`${ROUTES.musicSearch}?${new URLSearchParams({
                ...(query && { q: query }),
                ...(type && { type }),
              })}`}
              aria-current={type === current ? "page" : undefined}
            >
              {t(label)}
            </Link>
          </AppButton>
        ))}
      </nav>
    </search>
  );
};
