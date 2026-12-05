import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { SearchPanel } from "@/features/music/components/search-panel";
import { youtubeVideoId } from "@/features/music/utils/links";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

const SearchPage = async ({ searchParams }: Props) => {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  // A pasted YouTube link opens the video instead of searching for it
  const videoId = youtubeVideoId(query);
  if (videoId) redirect(`${ROUTES.musicWatch}/${videoId}`);

  const t = await getTranslations();
  if (!query) {
    return (
      <AppPage title={t("music.search")}>
        <p className="text-muted-foreground">{t("music.searchEmpty")}</p>
      </AppPage>
    );
  }
  return (
    <AppPage title={t("music.resultsFor", { query })} className="max-w-5xl">
      <SearchPanel key={query} query={query} />
    </AppPage>
  );
};

export default SearchPage;
