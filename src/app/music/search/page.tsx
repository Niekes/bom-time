import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { SearchBox } from "@/features/music/components/search-box";
import { SearchPanel } from "@/features/music/components/search-panel";
import { youtubePlaylistId, youtubeVideoId } from "@/features/music/utils/links";
import { watchPath } from "@/features/music/utils/paths";

type Props = { searchParams: Promise<{ q?: string | string[]; type?: string | string[] }> };

const SearchPage = async ({ searchParams }: Props) => {
  const { q, type: rawType } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const type = rawType === "playlist" ? rawType : undefined;
  // A pasted YouTube link opens the video (with its playlist following) or the playlist
  const videoId = youtubeVideoId(query);
  const playlistId = youtubePlaylistId(query);
  const link = videoId
    ? watchPath(videoId, playlistId)
    : playlistId && `${ROUTES.musicPlaylist}/${playlistId}`;
  if (link) redirect(link);

  const t = await getTranslations();
  return (
    <>
      {/* useSearchParams needs a Suspense boundary */}
      <Suspense>
        <SearchBox />
      </Suspense>
      {query ? (
        <AppPage title={t("music.resultsFor", { query })} className="max-w-5xl">
          <SearchPanel key={`${type ?? "all"}:${query}`} query={query} type={type} />
        </AppPage>
      ) : (
        <AppPage title={t("music.search")}>
          <p className="text-muted-foreground">{t("music.searchEmpty")}</p>
        </AppPage>
      )}
    </>
  );
};

export default SearchPage;
