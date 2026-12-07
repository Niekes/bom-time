import { useTranslations } from "next-intl";

import { AppPage } from "@/components/app-page";
import { FeedPanel } from "@/features/music/components/feed-panel";
import { RecentlyPlayed } from "@/features/music/components/recently-played";

const MusicPage = () => {
  const t = useTranslations();
  return (
    <AppPage title={t("music.title")} className="max-w-5xl">
      <RecentlyPlayed />
      <FeedPanel />
    </AppPage>
  );
};

export default MusicPage;
