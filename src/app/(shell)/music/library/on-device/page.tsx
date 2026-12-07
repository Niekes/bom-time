import { getTranslations } from "next-intl/server";

import { LibraryChips } from "@/app/(shell)/music/library/library-chips";
import { AppPage } from "@/components/app-page";
import { OnDevicePanel } from "@/features/music/components/on-device-panel";

const OnDevicePage = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("music.onDeviceTitle")} pinned={<LibraryChips />} className="max-w-5xl">
      <OnDevicePanel />
    </AppPage>
  );
};

export default OnDevicePage;
