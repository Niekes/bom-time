import { useTranslations } from "next-intl";

import { AppPage } from "@/components/app-page";
import { FeedPanel } from "@/features/music/components/feed-panel";
import { FolderLinks } from "@/features/music/components/folder-links";
import { RecentlyPlayed } from "@/features/music/components/recently-played";

const MusicPage = () => {
  const t = useTranslations();
  return (
    <AppPage title={t("nav.feed")}>
      <RecentlyPlayed />
      <FolderLinks parentId={null} />
      <FeedPanel />
    </AppPage>
  );
};

export default MusicPage;
