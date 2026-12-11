"use client";

import { useNetwork } from "ahooks";
import { ChefHat, ListMusic, Music, Search as SearchIcon, Settings } from "lucide-react";
import { useTranslations } from "next-intl";

import { useSearchEntries } from "@/app/(shell)/search-entries";
import { AppLinkList } from "@/components/app-link-list";
import { ROUTES } from "@/const/routes";
import { rankSearch } from "@/lib/search";

const ICONS = { song: Music, playlist: ListMusic, recipe: ChefHat, setting: Settings } as const;

/** Text with what matched in <mark>; React escapes every piece. */
const Marked = ({ segments }: { segments: { text: string; match: boolean }[] }) =>
  segments.map((segment, index) =>
    segment.match ? (
      // Pieces never reorder, so the index is a stable key
      <mark key={index} className="bg-transparent text-current underline underline-offset-2">
        {segment.text}
      </mark>
    ) : (
      segment.text
    ),
  );

/** The hits, best first, with a last link to a YouTube Search for the same words while online. */
export const SearchResults = ({ query, onPick }: { query: string; onPick: () => void }) => {
  const t = useTranslations();
  const { online = true } = useNetwork();
  const words = query.trim();
  const hits = rankSearch(useSearchEntries(), words);
  const links = hits.map(({ entry, title, subtitle }) => {
    const Icon = ICONS[entry.kind];
    return {
      href: entry.href,
      title: <Marked segments={title} />,
      subtitle: subtitle && <Marked segments={subtitle} />,
      media: (
        <>
          <Icon aria-hidden="true" className="size-6" />
          <span className="sr-only">{t(`search.kinds.${entry.kind}`)}</span>
        </>
      ),
    };
  });
  if (words && online) {
    links.push({
      href: `${ROUTES.musicSearch}?${new URLSearchParams({ search: words })}`,
      title: <>{t("search.onYouTube", { query: words })}</>,
      subtitle: undefined,
      media: <SearchIcon aria-hidden="true" className="size-6" />,
    });
  }
  return (
    <>
      {/* A status, always there so its first change is heard */}
      <output className={words && hits.length > 0 ? "sr-only" : "mt-4 block text-muted-foreground"}>
        {!words
          ? t("search.hint")
          : hits.length > 0
            ? t("search.results", { count: hits.length })
            : t("search.none")}
      </output>
      {links.length > 0 && (
        <AppLinkList label={t("nav.search")} links={links} onPick={onPick} oneLine />
      )}
    </>
  );
};
