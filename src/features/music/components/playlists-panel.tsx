"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import { ROUTES } from "@/const/routes";
import { useSavedPlaylists, useSetSavedPlaylist } from "@/features/music/api/use-saved-playlists";
import { ListSkeleton } from "@/features/music/components/skeletons";

/** The user's Saved Playlists, newest saved first, each removable; one that no longer loads says so. */
export const PlaylistsPanel = () => {
  const t = useTranslations();
  const list = useSavedPlaylists();
  const setSaved = useSetSavedPlaylist();

  if (list.isPending) return <ListSkeleton />;
  if (!list.data) return <p role="alert">{t("music.playlistsFailed")}</p>;
  if (list.data.length === 0) return <p>{t("music.playlistsEmpty")}</p>;
  return (
    <ul className="grid gap-3">
      {list.data.map((entry) => (
        <li key={entry.playlistId} className="flex items-center justify-between gap-3">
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
        </li>
      ))}
    </ul>
  );
};
