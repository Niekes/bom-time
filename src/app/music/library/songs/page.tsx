import { getTranslations } from "next-intl/server";

import { LibraryChips } from "@/app/music/library/library-chips";
import { AppPage } from "@/components/app-page";
import { SavedVideosPanel } from "@/features/music/components/saved-videos-panel";

const SongsPage = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("music.songsTitle")} pinned={<LibraryChips />} className="max-w-5xl">
      <SavedVideosPanel />
    </AppPage>
  );
};

export default SongsPage;
