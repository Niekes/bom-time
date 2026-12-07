import { getTranslations } from "next-intl/server";

import { LibraryChips } from "@/app/(shell)/music/library/library-chips";
import { AppPage } from "@/components/app-page";
import { WatchLaterPanel } from "@/features/music/components/watch-later-panel";

const WatchLaterPage = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("music.watchLaterTitle")} pinned={<LibraryChips />} className="max-w-5xl">
      <WatchLaterPanel />
    </AppPage>
  );
};

export default WatchLaterPage;
