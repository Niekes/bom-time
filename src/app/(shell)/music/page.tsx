import { useTranslations } from "next-intl";

import { AppPage } from "@/components/app-page";
import { RecentlyPlayed } from "@/features/music/components/recently-played";
import { SavedVideosPanel } from "@/features/music/components/saved-videos-panel";

const MusicPage = () => {
  const t = useTranslations();
  return (
    <AppPage title={t("nav.home")} className="max-w-5xl">
      <RecentlyPlayed />
      <h2 className="mb-4 text-lg font-semibold">{t("music.savedVideosTitle")}</h2>
      <SavedVideosPanel />
    </AppPage>
  );
};

export default MusicPage;
