import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AppPage } from "@/components/app-page";
import { ROUTES } from "@/const/routes";
import { folderIdParam } from "@/features/music/api/folder-input";
import { FolderPanel } from "@/features/music/components/folder-panel";

const FolderPage = async ({ params }: { params: Promise<{ folderId: string }> }) => {
  const { folderId } = await params;
  if (!folderIdParam.safeParse(folderId).success) notFound();
  const t = await getTranslations();
  return (
    <AppPage title={t("music.folder")} back={ROUTES.musicLibrary} className="max-w-5xl">
      <FolderPanel folderId={folderId} />
    </AppPage>
  );
};

export default FolderPage;
