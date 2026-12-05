import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { WatchPanel } from "@/features/music/components/watch-panel";
import { getVideo } from "@/features/music/server/invidious";
import { getSkipSegments } from "@/features/music/server/sponsorblock";
import { getUser } from "@/lib/db/queries";

const WatchPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [result, segments, t] = await Promise.all([
    getVideo(id),
    getUser().then((user) => getSkipSegments(id, user?.skipCategories ?? [])),
    getTranslations(),
  ]);
  if (!result.ok) {
    if (result.reason === "notFound") notFound();
    return (
      <AppPage title={t("music.title")}>
        <p role="alert">{t(`music.${result.reason}`)}</p>
      </AppPage>
    );
  }
  return (
    <AppPage title={result.video.title} className="max-w-5xl">
      <WatchPanel video={result.video} segments={segments} />
    </AppPage>
  );
};

export default WatchPage;
