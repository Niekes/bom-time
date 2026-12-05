import { useTranslations } from "next-intl";

import { AppPage } from "@/components/app-page";
import { FeedPanel } from "@/features/music/components/feed-panel";

const MusicPage = () => {
  const t = useTranslations();
  return (
    <AppPage title={t("music.title")} className="max-w-5xl">
      <FeedPanel />
    </AppPage>
  );
};

export default MusicPage;
