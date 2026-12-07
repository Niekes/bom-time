"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { ROUTES } from "@/const/routes";
import { useSavedPlaylists, useSetSavedPlaylist } from "@/features/music/api/use-saved-playlists";
import { MoveToFolder } from "@/features/music/components/move-to-folder";
import { ListSkeleton } from "@/features/music/components/skeletons";

/**
 * The user's Saved Playlists in one place, the top of the Library by default or a Folder, newest
 * saved first, each removable and movable; one that no longer loads says so.
 */
export const PlaylistsPanel = ({ folderId = null }: { folderId?: string | null }) => {
  const t = useTranslations();
  const list = useSavedPlaylists();
  const setSaved = useSetSavedPlaylist();

  if (list.isPending) return <ListSkeleton />;
  if (!list.data) return <p role="alert">{t("music.playlistsFailed")}</p>;
  // The empty Library says how to fill it; a Folder or a Library with everything filed away says nothing
  if (list.data.length === 0 && !folderId) return <p>{t("music.playlistsEmpty")}</p>;
  const filed = list.data.filter((entry) => entry.folderId === folderId);
  // A Folder lists by name, the top of the Library newest saved first
  const here = folderId ? filed.toSorted((a, b) => a.title.localeCompare(b.title)) : filed;
  if (here.length === 0) return null;
  return (
    <ul className="mb-6 grid gap-3">
      {here.map((entry) => (
        <li key={entry.playlistId} className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`${ROUTES.musicPlaylist}/${entry.playlistId}`} className="group grid">
            <span className="font-medium group-hover:underline">{entry.title}</span>
            <span className="text-sm text-muted-foreground">
              {entry.available ? entry.author : t("music.playlistGone")}
            </span>
          </Link>
          <AppButton
            variant="ghost"
            size="sm"
            disabled={setSaved.isPending}
            aria-label={t("music.removePlaylist", { title: entry.title })}
            onClick={() => {
              setSaved.mutate({ ...entry, saved: false });
            }}
          >
            {t("music.remove")}
          </AppButton>
          <MoveToFolder
            item={{ kind: "playlist", id: entry.playlistId }}
            title={entry.title}
            current={entry.folderId}
          />
        </li>
      ))}
    </ul>
  );
};
