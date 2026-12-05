import { useTranslations } from "next-intl";

import { AppPage } from "@/components/app-page";
import { ListSkeleton } from "@/features/music/components/skeletons";

// Shown the moment a link is clicked, while the server still waits on YouTube
const Loading = () => {
  const t = useTranslations();
  return (
    <AppPage title={t("music.title")} className="max-w-5xl">
      <ListSkeleton />
    </AppPage>
  );
};

export default Loading;
