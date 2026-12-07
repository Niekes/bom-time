import { getTranslations } from "next-intl/server";

import { LibraryChips } from "@/app/(shell)/music/library/library-chips";
import { AppPage } from "@/components/app-page";
import { HistoryPanel } from "@/features/music/components/history-panel";

const HistoryPage = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("music.history")} pinned={<LibraryChips />} className="max-w-5xl">
      <HistoryPanel />
    </AppPage>
  );
};

export default HistoryPage;
