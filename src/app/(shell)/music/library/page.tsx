import { getTranslations } from "next-intl/server";

import { LibraryChips } from "@/app/(shell)/music/library/library-chips";
import { AppPage } from "@/components/app-page";
import { FolderLinks } from "@/features/music/components/folder-links";
import { NewFolderForm } from "@/features/music/components/new-folder-form";
import { PlaylistsPanel } from "@/features/music/components/playlists-panel";

const PlaylistsPage = async () => {
  const t = await getTranslations();
  return (
    <AppPage title={t("music.playlistsTitle")} pinned={<LibraryChips />}>
      <FolderLinks parentId={null} />
      <NewFolderForm parentId={null} />
      <PlaylistsPanel />
    </AppPage>
  );
};

export default PlaylistsPage;
