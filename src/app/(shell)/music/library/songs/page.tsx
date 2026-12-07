import { getTranslations } from "next-intl/server";

import { LibraryChips } from "@/app/(shell)/music/library/library-chips";
import { AppPage } from "@/components/app-page";
import { SavedVideosPanel } from "@/features/music/components/saved-videos-panel";

const SavedVideosPage = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("music.savedVideosTitle")} pinned={<LibraryChips />} className="max-w-5xl">
      <SavedVideosPanel />
    </AppPage>
  );
};

export default SavedVideosPage;
