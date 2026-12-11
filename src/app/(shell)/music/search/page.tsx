import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LibraryChips } from "@/app/(shell)/music/library/library-chips";
import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { searchFilterOf } from "@/features/music/api/search-input";
import { SearchBox } from "@/features/music/components/search-box";
import { SearchPanel } from "@/features/music/components/search-panel";
import { youtubePlaylistId, youtubeVideoId } from "@/features/music/utils/links";
import { watchPath } from "@/features/music/utils/paths";

type Props = { searchParams: Promise<{ search?: string | string[]; type?: string | string[] }> };

const SearchPage = async ({ searchParams }: Props) => {
  // The field is named by Konsta's Searchbar (docs/adr/0014)
  const { search, type: rawType } = await searchParams;
  const query = typeof search === "string" ? search.trim() : "";
  const type = searchFilterOf(rawType);
  // A pasted YouTube link opens the video (with its playlist following) or the playlist
  const videoId = youtubeVideoId(query);
  const playlistId = youtubePlaylistId(query);
  const link = videoId
    ? watchPath(videoId, playlistId)
    : playlistId && `${ROUTES.musicPlaylist}/${playlistId}`;
  if (link) redirect(link);

  const t = await getTranslations();
  // The Library's chips above, like on its sections; useSearchParams needs a Suspense boundary
  const box = (
    <>
      <LibraryChips />
      <Suspense>
        <SearchBox />
      </Suspense>
    </>
  );
  return query ? (
    <AppPage title={t("music.resultsFor", { query })} pinned={box}>
      <SearchPanel key={`${type ?? "all"}:${query}`} query={query} type={type} />
    </AppPage>
  ) : (
    <AppPage title={t("music.search")} pinned={box}>
      <p className="text-muted-foreground">{t("music.searchEmpty")}</p>
    </AppPage>
  );
};

export default SearchPage;
