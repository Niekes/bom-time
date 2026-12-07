"use client";

import { useTranslations } from "next-intl";

import { useFolders } from "@/features/music/api/use-folders";
import { useSavedPlaylists } from "@/features/music/api/use-saved-playlists";
import { useSavedVideos } from "@/features/music/api/use-saved-videos";
import { FolderHeader } from "@/features/music/components/folder-header";
import { FolderLinks } from "@/features/music/components/folder-links";
import { NewFolderForm } from "@/features/music/components/new-folder-form";
import { PlaylistsPanel } from "@/features/music/components/playlists-panel";
import { SavedVideosPanel } from "@/features/music/components/saved-videos-panel";

/** A Folder: its header, then the folders, Saved Playlists and Saved Videos inside it. */
export const FolderPanel = ({ folderId }: { folderId: string }) => {
  const t = useTranslations();
  const folders = useFolders();
  const playlists = useSavedPlaylists();
  const videos = useSavedVideos();

  // Quick to load: every Library page has asked for the folders already
  if (folders.isPending) return null;
  const folder = folders.data?.find((candidate) => candidate.id === folderId);
  if (!folder) {
    return <p role="alert">{t(folders.data ? "music.folderMissing" : "music.folderFailed")}</p>;
  }
  const holds = [folders.data, playlists.data, videos.data].some((items) =>
    items?.some((item) => ("parentId" in item ? item.parentId : item.folderId) === folderId),
  );
  return (
    <>
      <FolderHeader folder={folder} />
      <FolderLinks parentId={folder.id} />
      <NewFolderForm parentId={folder.id} />
      <PlaylistsPanel folderId={folder.id} />
      <SavedVideosPanel folderId={folder.id} />
      {!holds && <p>{t("music.folderEmpty")}</p>}
    </>
  );
};
