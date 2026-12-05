import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { SkipUnplayable } from "@/features/music/components/list-player";
import { WatchPanel } from "@/features/music/components/watch-panel";
import { getVideo } from "@/features/music/server/invidious";
import { getPlaybackList } from "@/features/music/server/playback-list";
import { getSkipSegments } from "@/features/music/server/sponsorblock";
import { getUser } from "@/lib/db/queries";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ list?: string | string[] }>;
};

const WatchPage = async ({ params, searchParams }: Props) => {
  const [{ id }, { list: listId }] = await Promise.all([params, searchParams]);
  const user = getUser();
  const [result, segments, list, t] = await Promise.all([
    getVideo(id),
    user.then((u) => getSkipSegments(id, u?.skipCategories ?? [])),
    user.then((u) => getPlaybackList(listId, u?.id)),
    getTranslations(),
  ]);
  if (!result.ok) {
    if (result.reason === "notFound") notFound();
    return (
      <AppPage title={t("music.title")}>
        <p role="alert">{t(`music.${result.reason}`)}</p>
        {/* Only a video YouTube refuses; with Invidious down every next video would fail too */}
        {list && result.reason === "unavailable" && <SkipUnplayable videoId={id} list={list} />}
      </AppPage>
    );
  }
  return (
    <AppPage title={result.video.title} className="max-w-5xl">
      <WatchPanel video={result.video} segments={segments} list={list} />
    </AppPage>
  );
};

export default WatchPage;
