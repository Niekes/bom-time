import { useTranslations } from "next-intl";

import { AppPage } from "@/components/app-page";

// The Feed lands here (#11)
const MusicPage = () => {
  const t = useTranslations();
  return <AppPage title={t("music.title")} />;
};

export default MusicPage;
